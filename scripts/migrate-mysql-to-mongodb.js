import mariadb from "mariadb";
import { connectDatabase, disconnectDatabase, DailyRecordModel, ProfileModel, ReportingPeriodModel, MigrationModel } from "../src/db.js";
import { backfillLegacyDailyRecords } from "../src/migrations/dailyRecords.js";

const pool = mariadb.createPool({ host: process.env.MYSQL_HOST || "127.0.0.1", port: Number(process.env.MYSQL_PORT || 3306), user: process.env.MYSQL_USER || "dtr_app", password: process.env.MYSQL_PASSWORD || "dtr_app_password", database: process.env.MYSQL_DATABASE || "dtr", connectionLimit: 2 });
const date = (value) => value ? new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`) : null;
const run = async () => {
  await connectDatabase();
  const connection = await pool.getConnection();
  try {
    const profile = (await connection.query("SELECT * FROM Profile LIMIT 1"))[0];
    if (profile) await ProfileModel.findOneAndUpdate({ _id: "primary" }, { ...profile, _id: "primary" }, { upsert: true, new: true, setDefaultsOnInsert: true });
    const periods = await connection.query("SELECT * FROM ReportingPeriod ORDER BY startDate");
    for (const source of periods) {
      const records = await connection.query("SELECT * FROM DailyRecord WHERE periodId=? ORDER BY workDate", [source.id]);
      const dailyRecords = [];
      for (const record of records) {
        const tasks = await connection.query("SELECT * FROM TaskItem WHERE dailyRecordId=? ORDER BY position", [record.id]);
        dailyRecords.push({ ...record, _id: record.id, workDate: date(record.workDate), tasks: tasks.map((task) => ({ _id: task.id, position: task.position, text: task.text })) });
      }
      const leave = (await connection.query("SELECT * FROM LeaveRequest WHERE periodId=? LIMIT 1", [source.id]))[0];
      await ReportingPeriodModel.findOneAndUpdate({ _id: source.id }, { _id: source.id, startDate: date(source.startDate), endDate: date(source.endDate), dailyRecords, leaveRequest: leave ? { ...leave, _id: leave.id, dateFiled: date(leave.dateFiled), fromDate: date(leave.fromDate), toDate: date(leave.toDate), numberOfDays: Number(leave.numberOfDays) } : null, createdAt: source.createdAt, updatedAt: source.updatedAt }, { upsert: true, new: true, setDefaultsOnInsert: true });
    }
    await backfillLegacyDailyRecords({ periodModel: ReportingPeriodModel, dailyRecordModel: DailyRecordModel, migrationModel: MigrationModel, force: true });
  } finally { connection.release(); await pool.end(); await disconnectDatabase(); }
};
run().catch(async (error) => { console.error(error.message); await pool.end().catch(() => {}); await disconnectDatabase().catch(() => {}); process.exitCode = 1; });

import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { defaultApplication } from "./constants/application.js";
import { backfillLegacyDailyRecords } from "./migrations/dailyRecords.js";

const profileSchema = new mongoose.Schema({
  _id: { type: String, default: "primary" },
  employeeName: { type: String, default: "" }, employeeId: { type: String, default: "" }, position: { type: String, default: "" },
  projectAssignment: { type: String, default: "" }, validatorName: { type: String, default: "" }, supervisorName: { type: String, default: "" },
  shiftStartMinute: { type: Number, default: 420 }, shiftEndMinute: { type: Number, default: 960 }, standardBreakMinutes: { type: Number, default: 60 },
  regularLimitMinutes: { type: Number, default: 480 }, nightStartMinute: { type: Number, default: 1320 }, nightEndMinute: { type: Number, default: 360 },
  workdayMask: { type: Number, default: 62 }, timezone: { type: String, default: "Asia/Manila" }
}, { timestamps: true, bufferCommands: false, versionKey: false });

const taskSchema = new mongoose.Schema({ _id: { type: String, default: randomUUID }, position: Number, text: { type: String, default: "" } }, { _id: true, versionKey: false });
const dailyFields = {
  _id: { type: String, default: randomUUID }, workDate: Date, dayType: { type: String, default: "WORKDAY" }, clockInMinute: { type: Number, default: null }, clockOutMinute: { type: Number, default: null }, endsNextDay: { type: Boolean, default: false }, breakMinutes: { type: Number, default: 60 }, calculationMode: { type: String, default: "AUTO" }, regularMinutes: { type: Number, default: 0 }, nightDiffMinutes: { type: Number, default: 0 }, regularOtMinutes: { type: Number, default: 0 }, nightDiffOtMinutes: { type: Number, default: 0 }, restDayMinutes: { type: Number, default: 0 }, restDayOtMinutes: { type: Number, default: 0 }, holidayMinutes: { type: Number, default: 0 }, application: { type: String, default: defaultApplication }, activity: { type: String, default: "" }, accomplishmentType: { type: String, default: "" }, accomplishmentStatus: { type: String, default: "" }, hoursSpentMinutes: { type: Number, default: 0 }, remarks: { type: String, default: "" }, tasks: { type: [taskSchema], default: [] }
};
const dailySchema = new mongoose.Schema(dailyFields, { _id: true, versionKey: false });
const leaveSchema = new mongoose.Schema({ _id: { type: String, default: randomUUID }, dateFiled: Date, leaveType: String, fromDate: Date, toDate: Date, numberOfDays: Number, reason: { type: String, default: "" } }, { _id: true, versionKey: false });
const periodSchema = new mongoose.Schema({ _id: String, startDate: Date, endDate: Date, dailyRecords: { type: [dailySchema], default: undefined }, leaveRequest: { type: leaveSchema, default: null } }, { timestamps: true, optimisticConcurrency: true, bufferCommands: false });
periodSchema.index({ startDate: 1, endDate: 1 }, { unique: true });
const userSchema = new mongoose.Schema({ _id: { type: String, default: randomUUID }, username: { type: String, unique: true, lowercase: true, trim: true }, passwordHash: String }, { timestamps: true, versionKey: false, bufferCommands: false });
const dailyRecordSchema = new mongoose.Schema(dailyFields, { versionKey: false, bufferCommands: false });
dailyRecordSchema.index({ workDate: 1 }, { unique: true });
const migrationSchema = new mongoose.Schema({ _id: String, completedAt: { type: Date, default: Date.now } }, { versionKey: false, bufferCommands: false });

export const ProfileModel = mongoose.models.Profile || mongoose.model("Profile", profileSchema);
export const ReportingPeriodModel = mongoose.models.ReportingPeriod || mongoose.model("ReportingPeriod", periodSchema);
export const UserModel = mongoose.models.User || mongoose.model("User", userSchema);
export const DailyRecordModel = mongoose.models.DailyRecord || mongoose.model("DailyRecord", dailyRecordSchema);
export const MigrationModel = mongoose.models.DtrMigration || mongoose.model("DtrMigration", migrationSchema);

export const connectDatabase = async (uri = process.env.MONGODB_URI) => {
  if (!uri) throw new Error("MONGODB_URI is required");
  await mongoose.connect(uri, { dbName: "dtr", maxPoolSize: 5, serverSelectionTimeoutMS: 5000, bufferCommands: false, autoIndex: false });
  await Promise.all([ProfileModel.init(), ReportingPeriodModel.init(), UserModel.init(), DailyRecordModel.init(), MigrationModel.init()]);
  await DailyRecordModel.createIndexes();
  await backfillLegacyDailyRecords({ periodModel: ReportingPeriodModel, dailyRecordModel: DailyRecordModel, migrationModel: MigrationModel });
};

export const disconnectDatabase = async () => { if (mongoose.connection.readyState) await mongoose.disconnect(); };
export const pingDatabase = async () => mongoose.connection.db.admin().ping();
export const mongoModels = { profile: ProfileModel, period: ReportingPeriodModel, dailyRecord: DailyRecordModel, user: UserModel, migration: MigrationModel };

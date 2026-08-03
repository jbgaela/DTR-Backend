import { randomUUID } from "node:crypto";
export const createDailyRecordModel = (Period) => ({
  save: async ({ periodId, workDate, recordData, hours, tasks }) => {
    const period = await Period.findById(periodId);
    if (!period) return null;
    const index = period.dailyRecords.findIndex((record) => new Date(record.workDate).getTime() === new Date(workDate).getTime());
    const existing = index >= 0 ? period.dailyRecords[index] : null;
    const value = { _id: existing?._id || randomUUID(), workDate, ...recordData, ...hours, tasks: tasks.map((text, position) => ({ _id: randomUUID(), text, position })) };
    if (index >= 0) period.dailyRecords[index] = value; else period.dailyRecords.push(value);
    await period.save();
    return period.dailyRecords.find((record) => new Date(record.workDate).getTime() === new Date(workDate).getTime()).toObject();
  },
  remove: async (periodId, workDate) => { const result = await Period.updateOne({ _id: periodId }, { $pull: { dailyRecords: { workDate } } }); return { count: result.modifiedCount }; }
});

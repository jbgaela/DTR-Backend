import { randomUUID } from "node:crypto";
const recordDateKey = (value) => new Date(value).getTime();

export const createDailyRecordModel = (DailyRecord, Period) => ({
  listByRange: async (startDate, endDate) => {
    const currentRecords = await DailyRecord.find({ workDate: { $gte: startDate, $lte: endDate } }).sort({ workDate: 1 }).lean();
    if (!Period) return currentRecords;
    const legacyPeriods = await Period.find({ "dailyRecords.workDate": { $gte: startDate, $lte: endDate } }).select({ _id: 1, updatedAt: 1, dailyRecords: 1 }).sort({ updatedAt: -1, _id: 1 }).lean();
    const records = new Map(currentRecords.map((record) => [recordDateKey(record.workDate), record]));
    legacyPeriods.forEach((period) => (period.dailyRecords || []).forEach((record) => {
      const key = recordDateKey(record.workDate);
      if (record.workDate >= startDate && record.workDate <= endDate && !records.has(key)) records.set(key, record);
    }));
    return [...records.values()].sort((left, right) => recordDateKey(left.workDate) - recordDateKey(right.workDate));
  },
  save: async ({ workDate, recordData, hours, tasks }) => DailyRecord.findOneAndUpdate(
    { workDate },
    { $set: { workDate, ...recordData, ...hours, tasks: tasks.map((text, position) => ({ _id: randomUUID(), text, position })) }, $setOnInsert: { _id: randomUUID() } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean(),
  remove: async (workDate) => {
    const result = await DailyRecord.deleteOne({ workDate });
    const legacyResult = Period ? await Period.updateMany({ "dailyRecords.workDate": workDate }, { $pull: { dailyRecords: { workDate } } }) : null;
    return { count: result.deletedCount + (legacyResult?.modifiedCount || 0) };
  }
});

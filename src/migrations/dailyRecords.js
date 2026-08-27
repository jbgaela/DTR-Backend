import { randomUUID } from "node:crypto";

export const dailyRecordMigrationId = "daily-records-date-centric-v1";

const dateKey = (value) => {
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? null : timestamp;
};

const copyRecord = (record) => {
  const value = record?.toObject ? record.toObject() : record;
  return { ...value, _id: value?._id || randomUUID() };
};

export const selectLegacyDailyRecords = (periods) => {
  const selected = new Map();
  let conflictCount = 0;
  periods.forEach((period) => (period.dailyRecords || []).forEach((record) => {
    const key = dateKey(record.workDate);
    if (key === null) return;
    if (selected.has(key)) {
      conflictCount += 1;
      return;
    }
    selected.set(key, copyRecord(record));
  }));
  return { records: [...selected.values()], conflictCount };
};

export const backfillLegacyDailyRecords = async ({ periodModel, dailyRecordModel, migrationModel, force = false }) => {
  if (!force && await migrationModel.exists({ _id: dailyRecordMigrationId })) return { migrated: false, conflictCount: 0, recordCount: 0 };
  const periods = await periodModel.find({ "dailyRecords.0": { $exists: true } }).select({ _id: 1, updatedAt: 1, dailyRecords: 1 }).sort({ updatedAt: -1, _id: 1 }).lean();
  const { records, conflictCount } = selectLegacyDailyRecords(periods);
  if (records.length) await dailyRecordModel.bulkWrite(records.map((record) => ({ updateOne: { filter: { workDate: record.workDate }, update: { $setOnInsert: record }, upsert: true } })), { ordered: false });
  if (!force) await migrationModel.updateOne({ _id: dailyRecordMigrationId }, { $setOnInsert: { completedAt: new Date() } }, { upsert: true });
  return { migrated: true, conflictCount, recordCount: records.length };
};

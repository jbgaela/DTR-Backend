import { randomUUID } from "node:crypto";
import { periodForRange } from "../domain/date.js";
export const createPeriodModel = (Period) => ({
  findById: (id) => Period.findById(id).lean(),
  ensureByRange: async (startDate, endDate) => { const range = periodForRange(startDate, endDate); return Period.findOneAndUpdate({ startDate: range.startDate, endDate: range.endDate }, { $setOnInsert: { _id: randomUUID(), ...range, dailyRecords: [] } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean(); }
});

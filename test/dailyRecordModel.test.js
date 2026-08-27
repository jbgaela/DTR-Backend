import assert from "node:assert/strict";
import test from "node:test";
import { createDailyRecordModel } from "../src/models/dailyRecordModel.js";

const chain = (value) => ({
  select: () => chain(value),
  sort: () => chain(value),
  lean: async () => value
});

test("date-based records fall back to legacy embedded records for overlapping ranges", async () => {
  const model = createDailyRecordModel({
    find: () => chain([{ _id: "shared", workDate: new Date("2026-08-05T00:00:00.000Z") }])
  }, {
    find: () => chain([{ dailyRecords: [
      { _id: "legacy-duplicate", workDate: new Date("2026-08-05T00:00:00.000Z") },
      { _id: "legacy-only", workDate: new Date("2026-08-06T00:00:00.000Z") }
    ] }])
  });
  const records = await model.listByRange(new Date("2026-08-01T00:00:00.000Z"), new Date("2026-08-15T00:00:00.000Z"));
  assert.deepEqual(records.map((record) => record._id), ["shared", "legacy-only"]);
});

test("removing a date clears both date-based and legacy copies", async () => {
  let legacyUpdated = false;
  const model = createDailyRecordModel({ deleteOne: async () => ({ deletedCount: 1 }) }, { updateMany: async () => { legacyUpdated = true; return { modifiedCount: 1 }; } });
  const result = await model.remove(new Date("2026-08-05T00:00:00.000Z"));
  assert.equal(legacyUpdated, true);
  assert.equal(result.count, 2);
});

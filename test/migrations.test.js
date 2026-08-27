import assert from "node:assert/strict";
import test from "node:test";
import { selectLegacyDailyRecords } from "../src/migrations/dailyRecords.js";

test("legacy migration chooses the first record from newest-to-oldest periods", () => {
  const result = selectLegacyDailyRecords([
    { _id: "newer", dailyRecords: [{ _id: "new-record", workDate: new Date("2026-08-05T00:00:00.000Z"), remarks: "new" }] },
    { _id: "older", dailyRecords: [{ _id: "old-record", workDate: new Date("2026-08-05T00:00:00.000Z"), remarks: "old" }, { _id: "other", workDate: new Date("2026-08-06T00:00:00.000Z"), remarks: "other" }] }
  ]);
  assert.equal(result.conflictCount, 1);
  assert.deepEqual(result.records.map((record) => record._id), ["new-record", "other"]);
  assert.equal(result.records[0].remarks, "new");
});

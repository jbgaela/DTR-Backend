import assert from "node:assert/strict";
import test from "node:test";
import { formatDateOnly } from "../src/domain/date.js";
import { createPeriodService } from "../src/services/periodService.js";

const profile = { _id: "primary", timezone: "Asia/Manila" };

test("range-less current period selects the half containing today", async () => {
  let requestedRange;
  const service = createPeriodService({
    profileModel: { ensure: async () => profile },
    periodModel: {
      ensureByRange: async (startDate, endDate) => {
        requestedRange = { startDate, endDate };
        return { _id: "period", startDate, endDate };
      }
    },
    dailyRecordModel: { listByRange: async () => [] },
    now: () => new Date("2026-08-20T04:00:00.000Z")
  });
  const response = await service.current();
  assert.equal(formatDateOnly(requestedRange.startDate), "08/16/2026");
  assert.equal(formatDateOnly(requestedRange.endDate), "08/31/2026");
  assert.equal(response.period.startDate, "08/16/2026");
  assert.equal(response.period.endDate, "08/31/2026");
});

test("period responses hydrate only records in the requested range", async () => {
  let listedRange;
  const service = createPeriodService({
    profileModel: { ensure: async () => profile },
    periodModel: {
      ensureByRange: async (startDate, endDate) => ({ _id: "period", startDate, endDate })
    },
    dailyRecordModel: {
      listByRange: async (startDate, endDate) => {
        listedRange = { startDate, endDate };
        return [{ _id: "record", workDate: new Date("2026-08-05T00:00:00.000Z"), dayType: "WORKDAY", tasks: [] }];
      }
    },
    now: () => new Date("2026-08-20T04:00:00.000Z")
  });
  const response = await service.current({ startDate: new Date("2026-08-01T00:00:00.000Z"), endDate: new Date("2026-08-15T00:00:00.000Z") });
  assert.equal(formatDateOnly(listedRange.startDate), "08/01/2026");
  assert.equal(formatDateOnly(listedRange.endDate), "08/15/2026");
  assert.deepEqual(response.period.dailyRecords.map((record) => record.workDate), ["08/05/2026"]);
});

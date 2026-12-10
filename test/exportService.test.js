import assert from "node:assert/strict";
import test from "node:test";
import { createExportService } from "../src/services/exportService.js";

const period = {
  _id: "period-1",
  startDate: new Date("2026-09-16T00:00:00.000Z"),
  endDate: new Date("2026-09-30T00:00:00.000Z"),
  dailyRecords: []
};
const profile = { employeeName: "Jean Benedict C. Gaela" };

test("routes the overtime export to its generator and uses the company filename", async () => {
  const calls = [];
  const service = createExportService({
    periodService: { find: async (id) => { calls.push(["find", id]); return period; } },
    profileModel: { ensure: async () => profile },
    workbookGenerator: {
      dtr: async () => { throw new Error("unexpected dtr"); },
      accomplishments: async () => { throw new Error("unexpected accomplishments"); },
      overtime: async (value, receivedProfile) => {
        calls.push(["overtime", value, receivedProfile]);
        return Buffer.from("xlsx");
      }
    }
  });

  const result = await service.generate({ periodId: "period-1", kind: "overtime" });

  assert.deepEqual(result.buffer, Buffer.from("xlsx"));
  assert.equal(result.filename, "Overtime Activity - Jean Benedict C. Gaela - September 16 - 30.xlsx");
  assert.deepEqual(calls, [["find", "period-1"], ["overtime", period, profile]]);
});

test("keeps the existing DTR and accomplishments filenames", async () => {
  const service = createExportService({
    periodService: { find: async () => period },
    profileModel: { ensure: async () => profile },
    workbookGenerator: {
      dtr: async () => Buffer.from("dtr"),
      accomplishments: async () => Buffer.from("tasks"),
      overtime: async () => Buffer.from("overtime")
    }
  });

  assert.equal((await service.generate({ periodId: "period-1", kind: "dtr" })).filename, "DTR_09-16-2026_to_09-30-2026.xlsx");
  assert.equal((await service.generate({ periodId: "period-1", kind: "accomplishments" })).filename, "Task_Accomplishments_09-16-2026_to_09-30-2026.xlsx");
});

test("rejects an unknown export kind", async () => {
  const service = createExportService({
    periodService: { find: async () => period },
    profileModel: { ensure: async () => profile },
    workbookGenerator: {}
  });

  await assert.rejects(() => service.generate({ periodId: "period-1", kind: "unknown" }), /UNKNOWN_EXPORT_KIND/);
});

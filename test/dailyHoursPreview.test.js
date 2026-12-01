import assert from "node:assert/strict";
import test from "node:test";
import cookieParser from "cookie-parser";
import express from "express";
import jwt from "jsonwebtoken";
import { createDailyRecordController } from "../src/controllers/dailyRecordController.js";
import { createErrorHandler } from "../src/middleware/errorHandler.js";
import { createApiRouter } from "../src/routes/apiRoutes.js";
import { createDailyRecordService } from "../src/services/dailyRecordService.js";
import { dailyHoursPreviewSchema } from "../src/validation.js";

const profile = { shiftEndMinute: 960, nightStartMinute: 1320, nightEndMinute: 360 };
const input = { dayType: "WORKDAY", clockInMinute: 420, clockOutMinute: 960, endsNextDay: false, breakMinutes: 60, calculationMode: "AUTO" };
const hours = { regularMinutes: 480, nightDiffMinutes: 0, regularOtMinutes: 0, nightDiffOtMinutes: 0, restDayMinutes: 0, restDayOtMinutes: 0, holidayMinutes: 0 };

test("preview calculates without loading a period or persisting a record", async () => {
  let calculated;
  let persisted = false;
  const service = createDailyRecordService({
    periodService: { find: async () => { throw new Error("period should not be loaded"); } },
    profileModel: { ensure: async () => profile },
    dailyRecordModel: { save: async () => { persisted = true; } },
    calculator: (value, selectedProfile) => { calculated = { value, selectedProfile }; return hours; }
  });

  assert.deepEqual(await service.preview(input), hours);
  assert.deepEqual(calculated, { value: input, selectedProfile: profile });
  assert.equal(persisted, false);
});

test("preview returns zero for a taskless holiday even when the calculator returns hours", async () => {
  const service = createDailyRecordService({
    periodService: { find: async () => { throw new Error("period should not be loaded"); } },
    profileModel: { ensure: async () => profile },
    dailyRecordModel: { save: async () => { throw new Error("preview should not persist"); } },
    calculator: () => ({ ...hours, holidayMinutes: 480 })
  });

  assert.deepEqual(await service.preview({ ...input, dayType: "HOLIDAY", hasTasks: false }), {
    regularMinutes: 0,
    nightDiffMinutes: 0,
    regularOtMinutes: 0,
    nightDiffOtMinutes: 0,
    restDayMinutes: 0,
    restDayOtMinutes: 0,
    holidayMinutes: 0
  });
});

test("preview keeps the calculator result for a holiday with tasks", async () => {
  const calculated = { ...hours, holidayMinutes: 480 };
  const service = createDailyRecordService({
    periodService: { find: async () => { throw new Error("period should not be loaded"); } },
    profileModel: { ensure: async () => profile },
    dailyRecordModel: { save: async () => { throw new Error("preview should not persist"); } },
    calculator: () => calculated
  });

  assert.deepEqual(await service.preview({ ...input, dayType: "HOLIDAY", hasTasks: true }), calculated);
});

test("preview without hasTasks preserves the previous behavior", async () => {
  const calculated = { ...hours, holidayMinutes: 480 };
  const service = createDailyRecordService({
    periodService: { find: async () => { throw new Error("period should not be loaded"); } },
    profileModel: { ensure: async () => profile },
    dailyRecordModel: { save: async () => { throw new Error("preview should not persist"); } },
    calculator: () => calculated
  });

  assert.deepEqual(await service.preview({ ...input, dayType: "HOLIDAY" }), calculated);
});

test("preview controller validates the attendance-only body", async () => {
  let responseBody;
  const controller = createDailyRecordController({ dailyRecordService: { preview: async (value) => ({ ...hours, received: value }) } });
  await controller.preview({ body: input }, { json: (value) => { responseBody = value; } });
  assert.deepEqual(responseBody.received, input);
  assert.equal(responseBody.regularMinutes, 480);

  assert.throws(() => dailyHoursPreviewSchema.parse({ ...input, breakMinutes: -1 }));
});

test("preview route requires authentication", async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "preview-test-secret";
  const dailyRecord = createDailyRecordController({ dailyRecordService: { preview: async () => hours } });
  const noop = async (_request, response) => response.status(501).end();
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api", createApiRouter({
    health: { get: noop },
    profile: { get: noop, save: noop },
    period: { current: noop, get: noop },
    dailyRecord,
    leave: { save: noop, remove: noop },
    exportController: { dtr: noop, accomplishments: noop },
    auth: { login: noop, session: noop, logout: noop }
  }));
  app.use(createErrorHandler({ logger: { error: () => {} } }));
  const server = app.listen(0);
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const address = server.address();
    const url = `http://127.0.0.1:${address.port}/api/daily-hours/preview`;
    const body = JSON.stringify(input);
    const unauthorized = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body });
    assert.equal(unauthorized.status, 401);

    const token = jwt.sign({ username: "preview-test" }, process.env.JWT_SECRET);
    const authorized = await fetch(url, { method: "POST", headers: { "content-type": "application/json", cookie: `dtr_session=${token}` }, body });
    assert.equal(authorized.status, 200);
    assert.deepEqual(await authorized.json(), hours);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});

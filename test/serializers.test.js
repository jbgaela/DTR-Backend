import assert from "node:assert/strict";
import test from "node:test";
import { serializeDailyRecord } from "../src/models/serializers.js";

const zeroHours = {
  regularMinutes: 0,
  nightDiffMinutes: 0,
  regularOtMinutes: 0,
  nightDiffOtMinutes: 0,
  restDayMinutes: 0,
  restDayOtMinutes: 0,
  holidayMinutes: 0
};
const record = (overrides = {}) => ({
  _id: "synthetic-record",
  workDate: new Date("2026-11-30T00:00:00.000Z"),
  dayType: "HOLIDAY",
  clockInMinute: null,
  clockOutMinute: null,
  endsNextDay: false,
  breakMinutes: 0,
  calculationMode: "AUTO",
  activity: "API Development",
  accomplishmentType: "",
  accomplishmentStatus: "",
  hoursSpentMinutes: 0,
  remarks: "",
  tasks: [],
  ...zeroHours,
  ...overrides
});

test("a taskless holiday masks stored hours as effective zero and needs review", () => {
  const serialized = serializeDailyRecord(record({ clockInMinute: 420, clockOutMinute: 960, regularMinutes: 480, holidayMinutes: 480 }));

  assert.equal(serialized.regularMinutes, 0);
  assert.equal(serialized.holidayMinutes, 0);
  assert.equal(serialized.nightDiffMinutes, 0);
  assert.equal(serialized.holidayNeedsReview, true);
  assert.equal(serialized.workDate, "11/30/2026");
});

test("a taskless holiday without detail stays zero and does not need review", () => {
  const serialized = serializeDailyRecord(record());

  Object.entries(zeroHours).forEach(([key, _value]) => {
    assert.equal(serialized[key], 0);
  });
  assert.equal(serialized.holidayNeedsReview, false);
});

test("a worked holiday keeps its calculated hours and does not need review", () => {
  const serialized = serializeDailyRecord(record({
    clockInMinute: 420,
    clockOutMinute: 960,
    holidayMinutes: 480,
    tasks: [{ _id: "task-1", position: 0, text: "Worked the holiday" }]
  }));

  assert.equal(serialized.holidayMinutes, 480);
  assert.equal(serialized.holidayNeedsReview, false);
  assert.equal(serialized.tasks[0].text, "Worked the holiday");
});

test("a worked holiday missing a clock time keeps its hours and needs review", () => {
  const serialized = serializeDailyRecord(record({
    clockInMinute: 420,
    clockOutMinute: null,
    holidayMinutes: 480,
    tasks: [{ _id: "task-1", position: 0, text: "Worked the holiday" }]
  }));

  assert.equal(serialized.holidayMinutes, 480);
  assert.equal(serialized.holidayNeedsReview, true);
});

test("a non-holiday never needs holiday review and keeps its hours", () => {
  const serialized = serializeDailyRecord(record({
    dayType: "WORKDAY",
    clockInMinute: 420,
    clockOutMinute: 960,
    regularMinutes: 480
  }));

  assert.equal(serialized.regularMinutes, 480);
  assert.equal(serialized.holidayNeedsReview, false);
});

test("defaults the application for legacy records without one", () => {
  assert.equal(serializeDailyRecord(record()).application, "Credits & Collection System");
});

import assert from "node:assert/strict";
import test from "node:test";
import { calculateDailyHours } from "../src/domain/calculations.js";

const profile = { shiftEndMinute: 960, nightStartMinute: 1320, nightEndMinute: 360 };
const input = { dayType: "WORKDAY", clockInMinute: 420, clockOutMinute: 960, endsNextDay: false, breakMinutes: 60, calculationMode: "AUTO" };

test("calculates regular and overtime workday buckets", () => {
  assert.deepEqual(calculateDailyHours({ ...input, clockOutMinute: 1380 }, profile), {
    regularMinutes: 480,
    nightDiffMinutes: 0,
    regularOtMinutes: 360,
    nightDiffOtMinutes: 60,
    restDayMinutes: 0,
    restDayOtMinutes: 0,
    holidayMinutes: 0
  });
});

test("calculates Rest Day and Holiday buckets", () => {
  const restDay = calculateDailyHours({ ...input, dayType: "REST_DAY", breakMinutes: 60, clockOutMinute: 1140 }, profile);
  assert.equal(restDay.restDayMinutes, 480);
  assert.equal(restDay.restDayOtMinutes, 180);
  assert.equal(restDay.regularMinutes, 0);

  const holiday = calculateDailyHours({ ...input, dayType: "HOLIDAY", clockOutMinute: 1380 }, profile);
  assert.equal(holiday.holidayMinutes, 900);
  assert.equal(holiday.nightDiffMinutes, 60);
  assert.equal(holiday.restDayMinutes, 0);
});

test("handles missing times, Leave/Absent, overnight shifts, and overrides", () => {
  assert.equal(calculateDailyHours({ ...input, clockOutMinute: null }, profile).regularMinutes, 0);
  assert.equal(calculateDailyHours({ ...input, dayType: "LEAVE" }, profile).regularMinutes, 0);
  assert.equal(calculateDailyHours({ ...input, dayType: "ABSENT" }, profile).regularMinutes, 0);
  assert.equal(calculateDailyHours({ ...input, clockInMinute: 1320, clockOutMinute: 120, endsNextDay: true, breakMinutes: 0 }, profile).regularMinutes, 240);

  const overridden = calculateDailyHours({ ...input, calculationMode: "OVERRIDE", override: { regularMinutes: 300, regularOtMinutes: 60 } }, profile);
  assert.equal(overridden.regularMinutes, 300);
  assert.equal(overridden.regularOtMinutes, 60);
  assert.equal(overridden.nightDiffOtMinutes, 0);
});

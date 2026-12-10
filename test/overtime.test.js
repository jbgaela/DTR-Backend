import assert from "node:assert/strict";
import test from "node:test";
import {
  isOvertimeActivityRecord,
  overtimeActivityRows,
  overtimeActivityTotalHours,
  overtimeStartMinute,
  overtimeTotalMinutes
} from "../src/domain/overtime.js";

const profile = { employeeName: "Test Employee", projectAssignment: "Fallback Application" };

const record = (workDate, overrides = {}) => ({
  workDate: new Date(`${workDate}T00:00:00.000Z`),
  dayType: "WORKDAY",
  clockInMinute: 480,
  clockOutMinute: 1020,
  endsNextDay: false,
  breakMinutes: 60,
  calculationMode: "AUTO",
  regularMinutes: 480,
  nightDiffMinutes: 0,
  regularOtMinutes: 0,
  nightDiffOtMinutes: 0,
  restDayMinutes: 0,
  restDayOtMinutes: 0,
  holidayMinutes: 0,
  activity: "Credits & Collection System",
  accomplishmentType: "",
  accomplishmentStatus: "",
  hoursSpentMinutes: 0,
  remarks: "",
  tasks: [],
  ...overrides
});

test("builds overtime rows from the saved OT buckets and keeps the actual clock-out", () => {
  const period = {
    dailyRecords: [
      record("2026-09-21", {
        clockOutMinute: 7,
        endsNextDay: true,
        regularOtMinutes: 360,
        nightDiffOtMinutes: 123,
        remarks: "Validated overtime",
        tasks: [{ text: "First task" }, { text: "Second task" }]
      })
    ]
  };

  const rows = overtimeActivityRows(period, profile);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].employeeName, "Test Employee");
  assert.equal(rows[0].application, "Credits & Collection System");
  assert.equal(rows[0].taskDescription, "First task\nSecond task");
  assert.equal(rows[0].startMinute, 1020);
  assert.equal(rows[0].endMinute, 7);
  assert.equal(rows[0].endsNextDay, true);
  assert.equal(rows[0].hours, 8);
  assert.equal(rows[0].remarks, "Validated overtime");
  assert.equal(overtimeActivityTotalHours(rows), 8);
});

test("uses the clock-in as the start for rest-day overtime", () => {
  const period = {
    dailyRecords: [
      record("2026-09-20", {
        dayType: "REST_DAY",
        clockInMinute: 1200,
        clockOutMinute: 7,
        endsNextDay: true,
        regularMinutes: 0,
        restDayMinutes: 120,
        nightDiffOtMinutes: 127
      })
    ]
  };

  const [row] = overtimeActivityRows(period, profile);

  assert.equal(overtimeStartMinute(period.dailyRecords[0]), 1200);
  assert.equal(row.startMinute, 1200);
  assert.equal(row.endMinute, 7);
  assert.equal(row.hours, 4);
});

test("uses the full rest-day window when a saved break would reduce it", () => {
  const [row] = overtimeActivityRows({
    dailyRecords: [
      record("2026-12-05", {
        dayType: "REST_DAY",
        clockInMinute: 1140,
        clockOutMinute: 180,
        endsNextDay: true,
        breakMinutes: 60,
        regularMinutes: 0,
        restDayMinutes: 420,
        tasks: [{ text: "Rest-day work" }]
      })
    ]
  }, profile);

  assert.equal(row.startMinute, 1140);
  assert.equal(row.endMinute, 180);
  assert.equal(row.hours, 8);
});

test("keeps workday hours on the saved OT buckets when the clock window is longer", () => {
  const [row] = overtimeActivityRows({
    dailyRecords: [
      record("2026-12-07", {
        clockInMinute: 480,
        clockOutMinute: 60,
        endsNextDay: true,
        breakMinutes: 60,
        regularOtMinutes: 480,
        tasks: [{ text: "Workday overtime" }]
      })
    ]
  }, profile);

  assert.equal(row.startMinute, 1020);
  assert.equal(row.endMinute, 60);
  assert.equal(row.hours, 8);
});

test("excludes non-overtime, leave, absent, and taskless holiday records", () => {
  const period = {
    dailyRecords: [
      record("2026-09-16"),
      record("2026-09-17", { dayType: "LEAVE" }),
      record("2026-09-18", { dayType: "ABSENT" }),
      record("2026-09-19", { dayType: "HOLIDAY" }),
      record("2026-09-20", { dayType: "HOLIDAY", holidayMinutes: 480, tasks: [{ text: "Holiday work" }] }),
      record("2026-09-21", { regularOtMinutes: 60 })
    ]
  };

  assert.deepEqual(overtimeActivityRows(period, profile).map((row) => row.hours), [1]);
  assert.equal(isOvertimeActivityRecord(period.dailyRecords[0]), false);
  assert.equal(isOvertimeActivityRecord(period.dailyRecords[5]), true);
});

test("defaults the application when blank and keeps sub-hour rows", () => {
  const rows = overtimeActivityRows({
    dailyRecords: [
      record("2026-09-21", { application: "", regularOtMinutes: 30, tasks: [{ text: "Short task" }] }),
      record("2026-09-22", { application: "   ", regularOtMinutes: 60 })
    ]
  }, profile);

  assert.deepEqual(rows.map((row) => row.application), ["Credits & Collection System", "Credits & Collection System"]);
  assert.deepEqual(rows.map((row) => row.hours), [0, 1]);
  assert.equal(overtimeTotalMinutes({ regularOtMinutes: 30 }), 30);
});

test("uses the saved application instead of the activity field", () => {
  const [row] = overtimeActivityRows({
    dailyRecords: [
      record("2026-09-21", {
        application: "Client Portal",
        activity: "API Development",
        regularOtMinutes: 60
      })
    ]
  }, profile);

  assert.equal(row.application, "Client Portal");
});

test("sorts by work date and truncates task text to the Excel cell limit", () => {
  const longTask = "x".repeat(33000);
  const rows = overtimeActivityRows({
    dailyRecords: [
      record("2026-09-22", { regularOtMinutes: 60, tasks: [{ text: longTask }] }),
      record("2026-09-21", { regularOtMinutes: 60 })
    ]
  }, profile);

  assert.deepEqual(rows.map((row) => row.workDate.toISOString().slice(0, 10)), ["2026-09-21", "2026-09-22"]);
  assert.equal(rows[1].taskDescription.length, 32767);
  assert.ok(rows[1].taskDescription.endsWith("...[truncated]"));
});

test("detects an overnight clock-out even when the legacy flag is missing", () => {
  const rows = overtimeActivityRows({
    dailyRecords: [
      record("2026-09-21", {
        clockInMinute: 480,
        clockOutMinute: 3,
        endsNextDay: false,
        regularOtMinutes: 483
      })
    ]
  }, profile);

  assert.equal(rows[0].endsNextDay, true);
  assert.equal(rows[0].hours, 8);
});

import assert from "node:assert/strict";
import test from "node:test";
import { createDailyRecordService } from "../src/services/dailyRecordService.js";
import { createHolidayService } from "../src/services/holidayService.js";

const holidayService = createHolidayService();
const workDate = new Date("2026-11-01T00:00:00.000Z");
const period = {
  startDate: new Date("2026-11-01T00:00:00.000Z"),
  endDate: new Date("2026-11-15T00:00:00.000Z"),
  holidayCalendar: holidayService.getCalendar("11/01/2026", "11/15/2026")
};
const data = {
  dayType: "WORKDAY",
  clockInMinute: null,
  clockOutMinute: null,
  endsNextDay: false,
  breakMinutes: 0,
  calculationMode: "AUTO",
  activity: "Synthetic test task",
  accomplishmentType: "",
  accomplishmentStatus: "",
  hoursSpentMinutes: 0,
  remarks: "",
  tasks: []
};
const service = () => createDailyRecordService({
  periodService: { find: async () => period },
  profileModel: { ensure: async () => ({}) },
  dailyRecordModel: {
    save: async ({ workDate: date, recordData, hours, tasks }) => ({
      id: "synthetic-record",
      workDate: date,
      ...recordData,
      ...hours,
      tasks: tasks.map((text, position) => ({ id: "task-" + position, position, text }))
    })
  },
  calculator: () => ({
    regularMinutes: 0,
    nightDiffMinutes: 0,
    regularOtMinutes: 0,
    nightDiffOtMinutes: 0,
    restDayMinutes: 0,
    restDayOtMinutes: 0,
    holidayMinutes: 0
  }),
  holidayService,
  enforcementMode: "enforce"
});

test("requires a date and calendar-version acknowledgement for a holiday workday", async () => {
  await assert.rejects(
    () => service().save({ periodId: "synthetic", workDate, data }),
    (error) => {
      assert.equal(error.code, "HOLIDAY_WORKDAY_CONFIRMATION_REQUIRED");
      assert.equal(error.status, 409);
      assert.equal(error.fields.calendarVersion, period.holidayCalendar.version);
      assert.equal(error.fields.holidays[0].date, "11/01/2026");
      return true;
    }
  );
});

test("accepts a holiday workday only with a matching acknowledgement", async () => {
  const saved = await service().save({
    periodId: "synthetic",
    workDate,
    data: {
      ...data,
      holidayAcknowledgement: { date: "11/01/2026", calendarVersion: period.holidayCalendar.version }
    }
  });

  assert.equal(saved.dayType, "WORKDAY");
  assert.equal(saved.workDate, "11/01/2026");
});
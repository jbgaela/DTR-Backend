import assert from "node:assert/strict";
import test from "node:test";
import { createDailyRecordService } from "../src/services/dailyRecordService.js";
import { createHolidayService } from "../src/services/holidayService.js";

const holidayService = createHolidayService();
const workDate = new Date("2026-11-01T00:00:00.000Z");
const regularWorkDate = new Date("2026-11-02T00:00:00.000Z");
const period = {
  startDate: new Date("2026-11-01T00:00:00.000Z"),
  endDate: new Date("2026-11-15T00:00:00.000Z"),
  holidayCalendar: holidayService.getCalendar("11/01/2026", "11/15/2026")
};
const zeroHours = {
  regularMinutes: 0,
  nightDiffMinutes: 0,
  regularOtMinutes: 0,
  nightDiffOtMinutes: 0,
  restDayMinutes: 0,
  restDayOtMinutes: 0,
  holidayMinutes: 0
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
const holidayData = (overrides = {}) => ({ ...data, dayType: "HOLIDAY", ...overrides });
const service = ({ calculator = () => zeroHours } = {}) => createDailyRecordService({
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
  calculator,
  holidayService,
  enforcementMode: "enforce"
});

test("requires a date and calendar-version acknowledgement for a holiday workday", async () => {
  await assert.rejects(
    () => service({ calculator: () => ({ ...zeroHours, regularMinutes: 480 }) }).save({
      periodId: "synthetic",
      workDate,
      data: { ...data, clockInMinute: 420, clockOutMinute: 960 }
    }),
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
  const saved = await service({ calculator: () => ({ ...zeroHours, regularMinutes: 480 }) }).save({
    periodId: "synthetic",
    workDate,
    data: {
      ...data,
      clockInMinute: 420,
      clockOutMinute: 960,
      holidayAcknowledgement: { date: "11/01/2026", calendarVersion: period.holidayCalendar.version }
    }
  });

  assert.equal(saved.dayType, "WORKDAY");
  assert.equal(saved.workDate, "11/01/2026");
});

test("rejects a workday with no time in or time out", async () => {
  await assert.rejects(
    () => service({ calculator: () => ({ ...zeroHours, regularMinutes: 480 }) }).save({ periodId: "synthetic", workDate: regularWorkDate, data }),
    (error) => {
      assert.equal(error.code, "WORKDAY_TIMES_REQUIRED");
      assert.equal(error.status, 400);
      assert.ok(error.fields.clockInMinute);
      assert.ok(error.fields.clockOutMinute);
      return true;
    }
  );
});

test("rejects a workday with only a time in", async () => {
  await assert.rejects(
    () => service({ calculator: () => ({ ...zeroHours, regularMinutes: 480 }) }).save({
      periodId: "synthetic",
      workDate: regularWorkDate,
      data: { ...data, clockInMinute: 420, clockOutMinute: null }
    }),
    (error) => {
      assert.equal(error.code, "WORKDAY_TIMES_REQUIRED");
      assert.equal(error.fields.clockInMinute, undefined);
      assert.ok(error.fields.clockOutMinute);
      return true;
    }
  );
});

test("rejects a taskless holiday with clock times", async () => {
  await assert.rejects(
    () => service().save({ periodId: "synthetic", workDate, data: holidayData({ clockInMinute: 420, clockOutMinute: 960 }) }),
    (error) => {
      assert.equal(error.code, "HOLIDAY_TASKS_REQUIRED");
      assert.equal(error.status, 400);
      assert.ok(error.fields.tasks);
      return true;
    }
  );
});

test("rejects a taskless holiday with nonzero hours and no times", async () => {
  await assert.rejects(
    () => service({ calculator: () => ({ ...zeroHours, holidayMinutes: 480 }) }).save({ periodId: "synthetic", workDate, data: holidayData() }),
    (error) => {
      assert.equal(error.code, "HOLIDAY_TASKS_REQUIRED");
      assert.equal(error.status, 400);
      return true;
    }
  );
});

test("accepts a taskless holiday with no times and zero hours", async () => {
  const saved = await service().save({ periodId: "synthetic", workDate, data: holidayData() });

  assert.equal(saved.dayType, "HOLIDAY");
  assert.equal(saved.holidayMinutes, 0);
  assert.equal(saved.holidayNeedsReview, false);
});

test("rejects a holiday with tasks but a missing time", async () => {
  await assert.rejects(
    () => service().save({ periodId: "synthetic", workDate, data: holidayData({ clockInMinute: 420, clockOutMinute: null, tasks: ["Worked the holiday"] }) }),
    (error) => {
      assert.equal(error.code, "HOLIDAY_TIMES_REQUIRED");
      assert.equal(error.status, 400);
      assert.ok(error.fields.clockOutMinute);
      assert.equal(error.fields.clockInMinute, undefined);
      return true;
    }
  );
});

test("rejects a holiday with tasks but a missing time in", async () => {
  await assert.rejects(
    () => service().save({ periodId: "synthetic", workDate, data: holidayData({ clockInMinute: null, clockOutMinute: 960, tasks: ["Worked the holiday"] }) }),
    (error) => {
      assert.equal(error.code, "HOLIDAY_TIMES_REQUIRED");
      assert.ok(error.fields.clockInMinute);
      assert.equal(error.fields.clockOutMinute, undefined);
      return true;
    }
  );
});

test("accepts a holiday with tasks and both times", async () => {
  const saved = await service({ calculator: () => ({ ...zeroHours, holidayMinutes: 480 }) }).save({
    periodId: "synthetic",
    workDate,
    data: holidayData({ clockInMinute: 420, clockOutMinute: 960, tasks: ["Worked the holiday"] })
  });

  assert.equal(saved.dayType, "HOLIDAY");
  assert.equal(saved.holidayMinutes, 480);
  assert.equal(saved.tasks[0].text, "Worked the holiday");
  assert.equal(saved.holidayNeedsReview, false);
});

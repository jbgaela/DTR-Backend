import assert from "node:assert/strict";
import test from "node:test";
import { createHolidayService } from "../src/services/holidayService.js";

test("uses reviewed national proclamations for the November 2026 cutoff", () => {
  const calendar = createHolidayService().getCalendar("11/01/2026", "11/15/2026");

  assert.deepEqual(calendar.years, [{ year: 2026, status: "REVIEWED" }]);
  assert.equal(calendar.status, "REVIEWED");
  assert.deepEqual(calendar.holidays.map(({ date, name, classification }) => ({ date, name, classification })), [
    { date: "11/01/2026", name: "All Saints' Day", classification: "SPECIAL_NON_WORKING" },
    { date: "11/02/2026", name: "All Souls' Day", classification: "SPECIAL_NON_WORKING" }
  ]);
});

test("uses date-holidays candidates for years without a reviewed national override", () => {
  const calendar = createHolidayService().getCalendar("01/01/2027", "01/01/2027");

  assert.equal(calendar.status, "ESTIMATE");
  assert.deepEqual(calendar.years, [{ year: 2027, status: "ESTIMATE" }]);
  assert.equal(calendar.holidays[0].date, "01/01/2027");
  assert.equal(calendar.holidays[0].source, "DATE_HOLIDAYS");
  assert.equal(calendar.holidays[0].isNonWorking, true);
});
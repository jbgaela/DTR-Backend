import assert from "node:assert/strict";
import test from "node:test";
import { formatDateOnly, formatPeriodShortLabel, semiMonthlyRangeForDate } from "../src/domain/date.js";

const utcDate = (value) => new Date(`${value}T00:00:00.000Z`);

test("semi-monthly ranges use days 1-15 and 16 through month end", () => {
  const cases = [
    ["2026-01-01", "01/01/2026", "01/15/2026"],
    ["2026-01-15", "01/01/2026", "01/15/2026"],
    ["2026-01-16", "01/16/2026", "01/31/2026"],
    ["2026-02-20", "02/16/2026", "02/28/2026"],
    ["2028-02-20", "02/16/2028", "02/29/2028"],
    ["2026-04-20", "04/16/2026", "04/30/2026"],
    ["2026-07-20", "07/16/2026", "07/31/2026"]
  ];
  cases.forEach(([input, expectedStart, expectedEnd]) => {
    const range = semiMonthlyRangeForDate(utcDate(input));
    assert.equal(formatDateOnly(range.startDate), expectedStart);
    assert.equal(formatDateOnly(range.endDate), expectedEnd);
  });
});

test("short period labels omit repeated months and years", () => {
  assert.equal(formatPeriodShortLabel(utcDate("2026-09-16"), utcDate("2026-09-30")), "September 16 - 30");
  assert.equal(formatPeriodShortLabel(utcDate("2026-09-16"), utcDate("2026-10-15")), "September 16 - October 15");
  assert.equal(formatPeriodShortLabel(utcDate("2026-12-16"), utcDate("2027-01-15")), "December 16, 2026 - January 15, 2027");
});

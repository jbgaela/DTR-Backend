import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import { generateDtrWorkbook } from "../src/export/workbook.js";

const profile = { employeeName: "Test Employee", employeeId: "E-1", projectAssignment: "Project", validatorName: "Validator" };
const record = (workDate, dayType, values = {}) => ({
  workDate: new Date(`${workDate}T00:00:00.000Z`),
  dayType,
  clockInMinute: null,
  clockOutMinute: null,
  regularMinutes: 0,
  regularOtMinutes: 0,
  nightDiffOtMinutes: 0,
  restDayMinutes: 0,
  restDayOtMinutes: 0,
  holidayMinutes: 0,
  ...values
});

test("exports blank Holidays as labeled merged bands and preserves worked Holidays", async () => {
  const buffer = await generateDtrWorkbook({
    startDate: new Date("2026-08-01T00:00:00.000Z"),
    endDate: new Date("2026-08-07T00:00:00.000Z"),
    dailyRecords: [
      record("2026-08-01", "REST_DAY"),
      record("2026-08-02", "HOLIDAY"),
      record("2026-08-03", "HOLIDAY"),
      record("2026-08-04", "REST_DAY"),
      record("2026-08-05", "HOLIDAY", { clockInMinute: 420, clockOutMinute: 960, holidayMinutes: 480 }),
      record("2026-08-06", "HOLIDAY")
    ]
  }, profile);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("DTR");

  assert.equal(sheet.getCell("C7").value, "REST DAY");
  assert.equal(sheet.getCell("C8").value, "HOLIDAY");
  assert.equal(sheet.getCell("C10").value, "REST DAY");
  assert.equal(sheet.getCell("C12").value, "HOLIDAY");
  assert.equal(sheet.getCell("C11").value, "07:00");
  assert.equal(sheet.getCell("F11").value, "16:00");
  assert.equal(sheet.getCell("M11").value, 8);
  assert.equal(sheet.getCell("N11").value, "");
  assert.equal(sheet.getCell("M23").value, 8);
  assert.ok(sheet.model.merges.includes("C7:P7"));
  assert.ok(sheet.model.merges.includes("C8:P9"));
  assert.ok(sheet.model.merges.includes("C10:P10"));
  assert.ok(sheet.model.merges.includes("C12:P12"));
  assert.equal(sheet.model.merges.includes("C11:P11"), false);
});

test("exports legacy blank-string Holiday clocks as a labeled band", async () => {
  const buffer = await generateDtrWorkbook({
    startDate: new Date("2026-08-21T00:00:00.000Z"),
    endDate: new Date("2026-08-21T00:00:00.000Z"),
    dailyRecords: [record("2026-08-21", "HOLIDAY", { clockInMinute: "", clockOutMinute: "" })]
  }, profile);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("DTR");

  assert.equal(sheet.getCell("C7").value, "HOLIDAY");
  assert.equal(sheet.getCell("N7").value, "HOLIDAY");
  assert.ok(sheet.model.merges.includes("C7:P7"));
});

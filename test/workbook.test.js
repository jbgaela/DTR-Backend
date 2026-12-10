import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import { generateDtrWorkbook, generateOvertimeActivityWorkbook, generateTaskWorkbook } from "../src/export/workbook.js";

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
      record("2026-08-05", "HOLIDAY", { clockInMinute: 420, clockOutMinute: 960, holidayMinutes: 480, tasks: [{ text: "Worked the holiday" }] }),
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

test("exports a legacy worked holiday with hours and a missing time as worked detail", async () => {
  const buffer = await generateDtrWorkbook({
    startDate: new Date("2026-08-21T00:00:00.000Z"),
    endDate: new Date("2026-08-21T00:00:00.000Z"),
    dailyRecords: [record("2026-08-21", "HOLIDAY", { clockInMinute: null, clockOutMinute: 960, holidayMinutes: 480, tasks: [{ text: "Worked the holiday" }] })]
  }, profile);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("DTR");

  assert.equal(sheet.getCell("F7").value, "16:00");
  assert.equal(sheet.getCell("M7").value, 8);
  assert.equal(sheet.getCell("M23").value, 8);
  assert.equal(sheet.model.merges.includes("C7:P7"), false);
});

test("exports leave and absent days as labeled merged bands without clock-out, shift schedule, or hours", async () => {
  const buffer = await generateDtrWorkbook({
    startDate: new Date("2026-08-01T00:00:00.000Z"),
    endDate: new Date("2026-08-07T00:00:00.000Z"),
    dailyRecords: [
      record("2026-08-01", "LEAVE", { clockInMinute: 480, clockOutMinute: 960, regularMinutes: 480 }),
      record("2026-08-02", "LEAVE", { clockInMinute: 480, clockOutMinute: 960 }),
      record("2026-08-03", "ABSENT", { clockInMinute: 480, clockOutMinute: 960 }),
      record("2026-08-04", "ABSENT"),
      record("2026-08-05", "WORKDAY", { clockInMinute: 420, clockOutMinute: 960, regularMinutes: 480 }),
      record("2026-08-06", "LEAVE"),
      record("2026-08-07", "ABSENT")
    ]
  }, profile);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("DTR");

  assert.equal(sheet.getCell("C7").value, "LEAVE");
  assert.equal(sheet.getCell("C9").value, "ABSENT");
  assert.equal(sheet.getCell("C11").value, "07:00");
  assert.equal(sheet.getCell("F11").value, "16:00");
  assert.equal(sheet.getCell("N11").value, "7AM-4PM");
  assert.equal(sheet.getCell("C12").value, "LEAVE");
  assert.equal(sheet.getCell("C13").value, "ABSENT");
  assert.equal(sheet.getCell("F7").value, "LEAVE");
  assert.equal(sheet.getCell("N7").value, "LEAVE");
  assert.equal(sheet.getCell("F9").value, "ABSENT");
  assert.equal(sheet.getCell("N9").value, "ABSENT");
  assert.equal(sheet.getCell("G23").value, 8);
  assert.ok(sheet.model.merges.includes("C7:P8"));
  assert.ok(sheet.model.merges.includes("C9:P10"));
  assert.ok(sheet.model.merges.includes("C12:P12"));
  assert.ok(sheet.model.merges.includes("C13:P13"));
  assert.equal(sheet.model.merges.includes("C11:P11"), false);
});

test("task exports omit rest days without task text and keep remaining date blocks contiguous", async () => {
  const buffer = await generateTaskWorkbook({
    dailyRecords: [
      record("2026-08-04", "WORKDAY", { activity: "API Development" }),
      record("2026-08-03", "REST_DAY", { activity: "API Development", tasks: [{ text: "Completed maintenance" }] }),
      record("2026-08-02", "REST_DAY", { activity: "API Development", tasks: [{ text: "  " }, { text: "" }] }),
      record("2026-08-01", "REST_DAY", {
        activity: "API Development", accomplishmentType: "Development", accomplishmentStatus: "Completed",
        hoursSpentMinutes: 480, remarks: "No tasks entered", clockInMinute: 420, clockOutMinute: 960
      }),
      record("2026-08-05", "REST_DAY", { tasks: [] })
    ]
  });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("Tasks");
  const dates = [];
  sheet.getColumn(1).eachCell((cell) => {
    if (cell.value instanceof Date && cell.address === cell.master.address) dates.push(cell.value.toISOString().slice(0, 10));
  });

  assert.deepEqual(dates, ["2026-08-03", "2026-08-04"]);
  assert.equal(sheet.getCell("C3").value, "Completed maintenance");
  assert.equal(sheet.getCell("B9").value, "API Development");
  assert.ok(sheet.model.merges.includes("A3:A8"));
  assert.ok(sheet.model.merges.includes("A9:A14"));
  assert.equal(sheet.rowCount, 14);
});

test("task exports with only rest days without tasks contain no date entries", async () => {
  const buffer = await generateTaskWorkbook({
    dailyRecords: [record("2026-08-01", "REST_DAY", { activity: "API Development" })]
  });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("Tasks");

  sheet.eachRow((row) => row.eachCell((cell) => assert.equal(cell.value instanceof Date, false)));
  assert.equal(sheet.getCell("A3").value, null);
  assert.equal(sheet.getCell("B3").value, null);
  assert.equal(sheet.getCell("C3").value, null);
});

test("DTR export labels unentered non-working holidays with the generic holiday band", async () => {
  const buffer = await generateDtrWorkbook({
    startDate: new Date("2026-11-01T00:00:00.000Z"),
    endDate: new Date("2026-11-15T00:00:00.000Z"),
    dailyRecords: [],
    holidayCalendar: {
      holidays: [
        { date: "11/01/2026", name: "All Saints' Day", classification: "SPECIAL_NON_WORKING", isNonWorking: true },
        { date: "11/02/2026", name: "All Souls' Day", classification: "SPECIAL_NON_WORKING", isNonWorking: true }
      ]
    }
  }, profile);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("DTR");

  assert.equal(sheet.getCell("C7").value, "HOLIDAY");
  assert.ok(sheet.model.merges.includes("C7:P8"));
  assert.equal(sheet.getCell("C13").value, "REST DAY");
  assert.ok(sheet.model.merges.includes("C13:P14"));
  assert.ok(sheet.model.merges.includes("C20:P21"));
});

test("taskless holidays with stored times and hours export as a band with zero totals", async () => {
  const buffer = await generateDtrWorkbook({
    startDate: new Date("2026-11-30T00:00:00.000Z"),
    endDate: new Date("2026-11-30T00:00:00.000Z"),
    dailyRecords: [record("2026-11-30", "HOLIDAY", { clockInMinute: 420, clockOutMinute: 960, holidayMinutes: 480, regularMinutes: 480 })]
  }, profile);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("DTR");

  assert.equal(sheet.getCell("C7").value, "HOLIDAY");
  assert.equal(sheet.getCell("M23").value, "");
  assert.ok(sheet.model.merges.includes("C7:P7"));
});

test("taskless holidays with override hours but no times export as a band with zero totals", async () => {
  const buffer = await generateDtrWorkbook({
    startDate: new Date("2026-11-30T00:00:00.000Z"),
    endDate: new Date("2026-11-30T00:00:00.000Z"),
    dailyRecords: [record("2026-11-30", "HOLIDAY", { calculationMode: "OVERRIDE", regularMinutes: 480, holidayMinutes: 60, nightDiffMinutes: 30 })]
  }, profile);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("DTR");

  assert.equal(sheet.getCell("C7").value, "HOLIDAY");
  assert.equal(sheet.getCell("M23").value, "");
  assert.ok(sheet.model.merges.includes("C7:P7"));
});

test("consecutive taskless holidays export as one merged band with zero totals", async () => {
  const buffer = await generateDtrWorkbook({
    startDate: new Date("2026-11-28T00:00:00.000Z"),
    endDate: new Date("2026-11-30T00:00:00.000Z"),
    dailyRecords: [
      record("2026-11-28", "HOLIDAY", { clockInMinute: 420, clockOutMinute: 960, holidayMinutes: 480 }),
      record("2026-11-29", "HOLIDAY"),
      record("2026-11-30", "HOLIDAY", { holidayMinutes: 480 })
    ],
    holidayCalendar: { holidays: [{ date: "11/30/2026", name: "Synthetic Holiday", classification: "REGULAR", isNonWorking: true }] }
  }, profile);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("DTR");

  assert.equal(sheet.getCell("C7").value, "HOLIDAY");
  assert.ok(sheet.model.merges.includes("C7:P9"));
  assert.equal(sheet.getCell("M23").value, "");
});

test("accomplishments export omits taskless holidays and keeps worked holidays with tasks", async () => {
  const buffer = await generateTaskWorkbook({
    dailyRecords: [
      record("2026-11-01", "HOLIDAY", { activity: "API Development" }),
      record("2026-11-02", "HOLIDAY", { activity: "API Development", tasks: [{ text: "Completed a synthetic holiday task" }] })
    ]
  });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("Tasks");
  const exportedDates = [];
  sheet.getColumn(1).eachCell((cell) => {
    if (cell.value instanceof Date && cell.address === cell.master.address) exportedDates.push(cell.value.toISOString().slice(0, 10));
  });

  assert.deepEqual(exportedDates, ["2026-11-02"]);
  assert.equal(sheet.getCell("C3").value, "Completed a synthetic holiday task");
});

const excelMinuteOfDay = (value) => value instanceof Date
  ? value.getUTCHours() * 60 + value.getUTCMinutes()
  : Math.round(Number(value) * 1440);

test("overtime activity export uses saved OT buckets, actual clock-out, and the company template", async () => {
  const buffer = await generateOvertimeActivityWorkbook({
    startDate: new Date("2026-09-16T00:00:00.000Z"),
    endDate: new Date("2026-09-30T00:00:00.000Z"),
    dailyRecords: [
      record("2026-09-21", "WORKDAY", {
        clockInMinute: 480,
        clockOutMinute: 7,
        endsNextDay: true,
        breakMinutes: 0,
        regularOtMinutes: 360,
        nightDiffOtMinutes: 123,
        application: "Credits & Collection System",
        activity: "API Development",
        remarks: "Validated overtime",
        tasks: [{ text: "Reworked matched UBC daily search." }, { text: "Added identifier tie-breaking." }]
      }),
      record("2026-09-22", "REST_DAY", {
        clockInMinute: 1200,
        clockOutMinute: 7,
        endsNextDay: true,
        breakMinutes: 0,
        restDayMinutes: 120,
        nightDiffOtMinutes: 127,
        activity: "Credits & Collection System",
        tasks: [{ text: "Rest-day support." }]
      }),
      record("2026-09-23", "WORKDAY", { regularOtMinutes: 0, activity: "Not included" })
    ]
  }, { employeeName: "Test Employee", projectAssignment: "Fallback" });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("Overtime Monitor");

  assert.equal(sheet.getCell("A2").value.toISOString().slice(0, 10), "2026-09-21");
  assert.equal(sheet.getCell("B2").value, "Test Employee");
  assert.equal(sheet.getCell("C2").value, "Credits & Collection System");
  assert.equal(sheet.getCell("D2").value, "Reworked matched UBC daily search.\nAdded identifier tie-breaking.");
  assert.equal(excelMinuteOfDay(sheet.getCell("E2").value), 960);
  assert.equal(excelMinuteOfDay(sheet.getCell("F2").value), 7);
  assert.equal(sheet.getCell("G2").value, 8);
  assert.equal(sheet.getCell("H2").value, "Validated overtime");
  assert.equal(excelMinuteOfDay(sheet.getCell("E3").value), 1200);
  assert.equal(sheet.getCell("G3").value, 4);
  assert.equal(sheet.getCell("A4").value, null);
  assert.equal(sheet.getCell("K2").value.formula, "SUM(G2:G101)");
  assert.equal(sheet.getCell("K2").value.result, 12);
  assert.equal(sheet.getCell("J1").value, "Summary");
  assert.equal(sheet.getCell("J2").value, "Total OT Hours");
  assert.equal(sheet.getCell("J4").value, "Instructions:");
  const table = sheet.getTable("OTMonitoring");
  assert.equal(table.model.tableRef, "A1:H101");
  assert.equal(table.model.headerRow, true);
  assert.equal(table.model.totalsRow, false);
  assert.ok(table.model.columns.every((column) => column.filterButton === true));
});

test("overtime activity export uses the full rest-day window when a saved break would reduce it", async () => {
  const buffer = await generateOvertimeActivityWorkbook({
    startDate: new Date("2026-12-01T00:00:00.000Z"),
    endDate: new Date("2026-12-15T00:00:00.000Z"),
    dailyRecords: [
      record("2026-12-05", "REST_DAY", {
        clockInMinute: 1140,
        clockOutMinute: 180,
        endsNextDay: true,
        breakMinutes: 60,
        regularMinutes: 0,
        restDayMinutes: 420,
        activity: "API Development",
        tasks: [{ text: "Design and create a database table for storing Bank Share email recipients." }]
      })
    ]
  }, { employeeName: "Jean Benedict C. Gaela", projectAssignment: "API Development" });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("Overtime Monitor");

  assert.equal(sheet.getCell("A2").value.toISOString().slice(0, 10), "2026-12-05");
  assert.equal(excelMinuteOfDay(sheet.getCell("E2").value), 1140);
  assert.equal(excelMinuteOfDay(sheet.getCell("F2").value), 180);
  assert.equal(sheet.getCell("G2").value, 8);
  assert.equal(sheet.getCell("K2").value.result, 8);
  assert.equal(sheet.getCell("J3").value, null);
});

test("overtime activity export creates a blank template with a zero total", async () => {
  const buffer = await generateOvertimeActivityWorkbook({
    startDate: new Date("2026-09-16T00:00:00.000Z"),
    endDate: new Date("2026-09-30T00:00:00.000Z"),
    dailyRecords: []
  }, { employeeName: "Test Employee", projectAssignment: "Project" });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("Overtime Monitor");

  assert.equal(sheet.getCell("A2").value, null);
  assert.equal(sheet.getCell("G2").value, null);
  assert.equal(sheet.getCell("K2").value.formula, "SUM(G2:G101)");
  assert.equal(sheet.getCell("K2").value.result ?? 0, 0);
});

test("overtime activity export expands the table and summary for more than 100 rows", async () => {
  const records = Array.from({ length: 105 }, (_, index) => record(
    new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10),
    "WORKDAY",
    { regularOtMinutes: 60, activity: "Bulk application", tasks: [{ text: `Task ${index + 1}` }] }
  ));
  const buffer = await generateOvertimeActivityWorkbook({
    startDate: new Date("2026-01-01T00:00:00.000Z"),
    endDate: new Date("2026-04-30T00:00:00.000Z"),
    dailyRecords: records
  }, { employeeName: "Test Employee", projectAssignment: "Project" });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.getWorksheet("Overtime Monitor");

  assert.equal(sheet.getTable("OTMonitoring").model.tableRef, "A1:H106");
  assert.equal(sheet.getCell("A106").value.toISOString().slice(0, 10), "2026-04-15");
  assert.equal(sheet.getCell("G106").value, 1);
  assert.equal(sheet.getCell("K2").value.formula, "SUM(G2:G106)");
  assert.equal(sheet.getCell("K2").value.result, 105);
});

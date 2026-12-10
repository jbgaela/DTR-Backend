import ExcelJS from "exceljs";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { messages } from "../constants/messages.js";
import { payrollRules } from "../constants/payroll.js";
import { formatDateOnly, formatPeriodLabel, listDates, parseDateOnly } from "../domain/date.js";
import { isOvertimeRecord } from "../domain/calculations.js";
import { hasStoredHours, hasTaskText, isBlankClock, isTasklessHoliday, isWorkedHoliday, taskText } from "../domain/dailyRecords.js";
import { overtimeActivityRows, overtimeActivityTotalHours } from "../domain/overtime.js";

const defaultTemplateDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../templates");
const templatePath = (name) => path.resolve(process.env.TEMPLATE_DIR || defaultTemplateDirectory, name);
const dateText = (date) => formatDateOnly(date);
const timeText = (minutes) => isBlankClock(minutes) ? "" : `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const timeFraction = (minute) => typeof minute === "number" ? (minute % 1440) / 1440 : "";
const wholeHours = (minutes) => Math.floor(Number(minutes || 0) / 60);
const hoursValue = (minutes) => {
  const hours = wholeHours(minutes);
  return hours > 0 ? hours : "";
};
const periodText = (period) => formatPeriodLabel(period.startDate, period.endDate);
const clearRowDetail = (sheet, row) => {
  for (let column = 4; column <= 16; column += 1) sheet.getCell(row, column).value = "";
};
const recordMap = (period) => new Map(period.dailyRecords.map((record) => [dateText(record.workDate), record]));
const holidayMap = (period) => new Map((period.holidayCalendar?.holidays || []).filter((holiday) => holiday.isNonWorking).map((holiday) => [holiday.date, holiday]));

const setValue = (sheet, address, value) => { sheet.getCell(address).value = value ?? ""; };
const setDateValue = (sheet, address, value, numberFormat = "mm/dd/yyyy") => { const cell = sheet.getCell(address); cell.value = value; cell.numFmt = numberFormat; };
const dateValue = (value) => value instanceof Date ? value : parseDateOnly(value);
const setWorkbookTextColor = (workbook) => {
  workbook.worksheets.forEach((sheet) => {
    for (let row = 1; row <= sheet.rowCount; row += 1) {
      for (let column = 1; column <= sheet.columnCount; column += 1) {
        const cell = sheet.getCell(row, column);
        cell.font = { ...cell.font, color: { argb: "FF000000" } };
      }
    }
  });
};
const setWorkbookCenterAlignment = (workbook) => {
  workbook.worksheets.forEach((sheet) => {
    for (let row = 1; row <= sheet.rowCount; row += 1) {
      for (let column = 1; column <= sheet.columnCount; column += 1) {
        const cell = sheet.getCell(row, column);
        cell.alignment = { ...cell.alignment, horizontal: "center", vertical: "middle" };
      }
    }
  });
};
const setDtrWhiteLabels = (sheet) => {
  for (let column = 1; column <= 16; column += 1) {
    const cell = sheet.getCell(2, column);
    cell.font = { ...cell.font, color: { argb: "FFFFFFFF" } };
  }
  const totalHoursCell = sheet.getCell("F23");
  totalHoursCell.font = { ...totalHoursCell.font, color: { argb: "FFFFFFFF" } };
};
const ensureWorkbookTheme = (workbook) => {
  const themes = workbook.model?.themes;
  if (themes && Object.keys(themes).length === 0) workbook.clearThemes();
};
const fitSheetToPage = (sheet) => {
  sheet.pageSetup.orientation = "landscape";
  sheet.pageSetup.horizontalDpi = 300;
  sheet.pageSetup.verticalDpi = 300;
  sheet.pageSetup.fitToPage = true;
  sheet.pageSetup.fitToWidth = 1;
  sheet.pageSetup.fitToHeight = 0;
};

const resetSheetView = (sheet) => {
  const view = sheet.views[0];
  if (view) {
    view.activeCell = "A1";
    view.topLeftCell = "A1";
    return;
  }
  sheet.views = [{ activeCell: "A1", topLeftCell: "A1" }];
};

const clearOtRows = (sheet, startRow, endRow) => {
  for (let row = startRow; row <= endRow; row += 1) {
    for (let column = 1; column <= 10; column += 1) sheet.getCell(row, column).value = null;
  }
};

const cellCoordinates = (address) => {
  const match = address.match(/^([A-Z]+)(\d+)$/);
  if (!match) return null;
  const column = [...match[1]].reduce((total, character) => total * 26 + character.charCodeAt(0) - 64, 0);
  return { column, row: Number(match[2]) };
};

const mergeCoordinates = (merge) => {
  const [startAddress, endAddress] = merge.split(":");
  const start = cellCoordinates(startAddress);
  const end = cellCoordinates(endAddress || startAddress);
  if (!start || !end) return null;
  return { top: start.row, bottom: end.row, left: start.column, right: end.column };
};

const unmergeLabeledRows = (sheet, startRow, endRow) => {
  const merges = [...(sheet.model.merges || [])];
  merges.filter((merge) => {
    const coordinates = mergeCoordinates(merge);
    return coordinates
      && coordinates.left <= 16
      && coordinates.right >= 3
      && coordinates.top <= endRow
      && coordinates.bottom >= startRow;
  }).forEach((merge) => sheet.unMergeCells(merge));
};

const mergeLabeledRuns = (sheet, rows) => {
  if (!rows.length) return;
  let startRow = rows[0];
  let previousRow = rows[0];
  const mergeRun = (runStart, runEnd) => {
    unmergeLabeledRows(sheet, runStart, runEnd);
    sheet.mergeCells(`C${runStart}:P${runEnd}`);
  };
  rows.slice(1).forEach((row) => {
    if (row !== previousRow + 1) {
      mergeRun(startRow, previousRow);
      startRow = row;
    }
    previousRow = row;
  });
  mergeRun(startRow, previousRow);
};

const populateDtrSheet = (sheet, period, profile) => {
  setValue(sheet, "D3", profile.employeeName);
  setValue(sheet, "N3", profile.employeeId);
  setValue(sheet, "D4", profile.projectAssignment);
  setValue(sheet, "N4", profile.validatorName);
  setValue(sheet, "F5", periodText(period));
  setValue(sheet, "N5", messages.shiftSchedule);
  setValue(sheet, "A26", profile.employeeName);
  const records = recordMap(period);
  const holidays = holidayMap(period);
  const totals = { regularHours: 0, regularOtHours: 0, nightDiffOtHours: 0, restDayHours: 0, restDayOtHours: 0, holidayHours: 0 };
  const blankRestDayRows = [];
  const blankHolidayRows = [];
  const leaveRows = [];
  const absentRows = [];
  listDates(period.startDate, period.endDate).forEach((date, index) => {
    const row = 7 + index;
    const key = dateText(date);
    const record = records.get(key);
    setDateValue(sheet, `A${row}`, date);
    if (!record) {
      if (holidays.has(key)) {
        setValue(sheet, `C${row}`, messages.holidayLabel);
        blankHolidayRows.push(row);
      } else if (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
        setValue(sheet, `C${row}`, messages.restDayLabel);
        blankRestDayRows.push(row);
      }
      return;
    }
    const timeIn = timeText(record.clockInMinute);
    const hasNoTime = isBlankClock(record.clockInMinute) && isBlankClock(record.clockOutMinute);
    if (record.dayType === "LEAVE" || record.dayType === "ABSENT") {
      unmergeLabeledRows(sheet, row, row);
      setValue(sheet, `C${row}`, record.dayType === "LEAVE" ? messages.leaveLabel : messages.absentLabel);
      (record.dayType === "LEAVE" ? leaveRows : absentRows).push(row);
      clearRowDetail(sheet, row);
      return;
    }
    if (isTasklessHoliday(record)) {
      unmergeLabeledRows(sheet, row, row);
      setValue(sheet, `C${row}`, messages.holidayLabel);
      blankHolidayRows.push(row);
      clearRowDetail(sheet, row);
      return;
    }
    if (isWorkedHoliday(record) && hasNoTime && !hasStoredHours(record)) {
      unmergeLabeledRows(sheet, row, row);
      setValue(sheet, `C${row}`, messages.holidayLabel);
      blankHolidayRows.push(row);
      clearRowDetail(sheet, row);
      return;
    }
    if (record.dayType === "REST_DAY") {
      setValue(sheet, `C${row}`, timeIn || messages.restDayLabel);
      if (hasNoTime) blankRestDayRows.push(row);
    }
    else if (record.dayType === "LEAVE") setValue(sheet, `C${row}`, messages.leaveLabel);
    else if (record.dayType === "HOLIDAY") {
      setValue(sheet, `C${row}`, timeIn);
    }
    else setValue(sheet, `C${row}`, timeIn);
    setValue(sheet, `F${row}`, timeText(record.clockOutMinute));
    setValue(sheet, `G${row}`, hoursValue(record.regularMinutes));
    setValue(sheet, `I${row}`, hoursValue(record.regularOtMinutes));
    setValue(sheet, `J${row}`, hoursValue(record.nightDiffOtMinutes));
    setValue(sheet, `K${row}`, hoursValue(record.restDayMinutes));
    setValue(sheet, `L${row}`, hoursValue(record.restDayOtMinutes));
    setValue(sheet, `M${row}`, hoursValue(record.holidayMinutes));
    setValue(sheet, `N${row}`, record.dayType === "REST_DAY" || record.dayType === "HOLIDAY" ? "" : messages.shiftSchedule);
    totals.regularHours += wholeHours(record.regularMinutes);
    totals.regularOtHours += wholeHours(record.regularOtMinutes);
    totals.nightDiffOtHours += wholeHours(record.nightDiffOtMinutes);
    totals.restDayHours += wholeHours(record.restDayMinutes);
    totals.restDayOtHours += wholeHours(record.restDayOtMinutes);
    totals.holidayHours += wholeHours(record.holidayMinutes);
  });
  mergeLabeledRuns(sheet, blankRestDayRows);
  mergeLabeledRuns(sheet, blankHolidayRows);
  mergeLabeledRuns(sheet, leaveRows);
  mergeLabeledRuns(sheet, absentRows);
  setValue(sheet, "G23", totals.regularHours || "");
  setValue(sheet, "I23", totals.regularOtHours || "");
  setValue(sheet, "J23", totals.nightDiffOtHours || "");
  setValue(sheet, "K23", totals.restDayHours || "");
  setValue(sheet, "L23", totals.restDayOtHours || "");
  setValue(sheet, "M23", totals.holidayHours || "");
};

const populateLeaveSheet = (sheet, period, profile) => {
  const leave = period.leaveRequest;
  if (!leave) return;
  setValue(sheet, "B13", profile.employeeName);
  setDateValue(sheet, "G13", dateValue(leave.dateFiled));
  setValue(sheet, "B14", profile.position);
  setValue(sheet, "G15", leave.leaveType === "SICK" ? "X" : "");
  setValue(sheet, "G17", leave.leaveType === "VACATION" ? "X" : "");
  setDateValue(sheet, "B17", dateValue(leave.fromDate));
  setDateValue(sheet, "B18", dateValue(leave.toDate));
  setValue(sheet, "B19", Number(leave.numberOfDays));
  setValue(sheet, "B20", leave.reason);
};

const populateOtSheet = (sheet, period, profile) => {
  setValue(sheet, "B7", "");
  setValue(sheet, "E9", profile.employeeName);
  setValue(sheet, "I9", profile.employeeName);
  setValue(sheet, "E10", periodText(period));
  setValue(sheet, "E27", profile.employeeName);
  const records = period.dailyRecords.filter((record) => isOvertimeRecord(record) && !isTasklessHoliday(record)).sort((a, b) => a.workDate - b.workDate);
  clearOtRows(sheet, 13, 25);
  records.forEach((record, index) => {
    const row = 13 + index;
    const start = record.dayType === "WORKDAY" ? payrollRules.standardShiftEndMinute : record.clockInMinute;
    setDateValue(sheet, `B${row}`, record.workDate, "yyyy-mm-dd");
    setValue(sheet, `C${row}`, timeText(start));
    setValue(sheet, `D${row}`, timeText(record.clockOutMinute));
    setValue(sheet, `F${row}`, hoursValue(record.regularOtMinutes + record.nightDiffOtMinutes + record.restDayMinutes + record.restDayOtMinutes));
    setValue(sheet, `G${row}`, taskText(record));
  });
};

const copyRowStyle = (source, target) => {
  for (let column = 1; column <= 10; column += 1) {
    target.getCell(column).style = { ...source.getCell(column).style };
  }
  target.height = source.height;
};

const createTaskSheet = (sourceSheet, blockCount) => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Tasks");
  for (let column = 1; column <= 10; column += 1) sheet.getColumn(column).width = sourceSheet.getColumn(column).width;
  const rows = Math.max(2 + blockCount * 6, 8);
  for (let rowNumber = 1; rowNumber <= rows; rowNumber += 1) copyRowStyle(sourceSheet.getRow(rowNumber), sheet.getRow(rowNumber));
  for (let column = 1; column <= 7; column += 1) sheet.getCell(1, column).value = sourceSheet.getCell(1, column).value;
  sheet.mergeCells("A2:G2");
  for (let block = 0; block < blockCount; block += 1) {
    const startRow = 3 + block * 6;
    sheet.mergeCells(`A${startRow}:A${startRow + 5}`);
    sheet.mergeCells(`B${startRow}:B${startRow + 5}`);
    sheet.mergeCells(`C${startRow}:C${startRow + 5}`);
  }
  return { workbook, sheet };
};

const populateTaskSheet = (sheet, records) => {
  const lastRow = Math.max(2, 3 + records.length * 6 - 1);
  for (let row = 3; row <= lastRow; row += 1) {
    for (let column = 1; column <= 7; column += 1) sheet.getCell(row, column).value = null;
  }
  records.forEach((record, index) => {
    const row = 3 + index * 6;
    setDateValue(sheet, `A${row}`, record.workDate);
    setValue(sheet, `B${row}`, record.activity);
    setValue(sheet, `C${row}`, taskText(record));
    setValue(sheet, `D${row}`, record.accomplishmentType);
    setValue(sheet, `E${row}`, record.accomplishmentStatus);
    setValue(sheet, `F${row}`, hoursValue(record.hoursSpentMinutes));
    setValue(sheet, `G${row}`, record.remarks);
  });
};

export const generateDtrWorkbook = async (period, profile) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath("dtr-template.xlsx"));
  const dtr = workbook.getWorksheet("DTR") || workbook.worksheets[0];
  const leave = workbook.getWorksheet("LEAVE FORM");
  const ot = workbook.getWorksheet("OT FORM");
  populateDtrSheet(dtr, period, profile);
  if (leave) populateLeaveSheet(leave, period, profile);
  if (ot) populateOtSheet(ot, period, profile);
  setWorkbookTextColor(workbook);
  setWorkbookCenterAlignment(workbook);
  setDtrWhiteLabels(dtr);
  fitSheetToPage(dtr);
  if (leave) {
    fitSheetToPage(leave);
    leave.pageSetup.fitToHeight = 1;
  }
  if (ot) fitSheetToPage(ot);
  ensureWorkbookTheme(workbook);
  return workbook.xlsx.writeBuffer();
};

export const generateTaskWorkbook = async (period) => {
  const templateWorkbook = new ExcelJS.Workbook();
  await templateWorkbook.xlsx.readFile(templatePath("tasks-template.xlsx"));
  const sourceSheet = templateWorkbook.getWorksheet("Tasks") || templateWorkbook.worksheets[0];
  const records = period.dailyRecords.filter((record) => {
    if (isTasklessHoliday(record)) return false;
    if (record.dayType === "REST_DAY" && !hasTaskText(record)) return false;
    return record.activity || (record.tasks || []).length > 0 || record.accomplishmentType || record.accomplishmentStatus || record.hoursSpentMinutes || record.remarks;
  }).sort((a, b) => a.workDate - b.workDate);
  const { workbook, sheet } = createTaskSheet(sourceSheet, Math.max(records.length, 1));
  populateTaskSheet(sheet, records);
  resetSheetView(sheet);
  fitSheetToPage(sheet);
  setWorkbookTextColor(workbook);
  setWorkbookCenterAlignment(workbook);
  ensureWorkbookTheme(workbook);
  return workbook.xlsx.writeBuffer();
};

export const generateOvertimeActivityWorkbook = async (period, profile) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath("overtime-activity-template.xlsx"));
  const sheet = workbook.getWorksheet("Overtime Monitor") || workbook.worksheets[0];
  const rows = overtimeActivityRows(period, profile);
  const totalHours = overtimeActivityTotalHours(rows);
  for (let rowNumber = 2; rowNumber <= 101; rowNumber += 1) {
    for (let column = 1; column <= 8; column += 1) sheet.getCell(rowNumber, column).value = null;
  }
  rows.forEach((data, index) => {
    const row = sheet.getRow(2 + index);
    const dateCell = row.getCell(1);
    dateCell.value = dateValue(data.workDate);
    dateCell.numFmt = "mm/dd/yyyy";
    dateCell.alignment = { horizontal: "center", vertical: "middle" };
    const nameCell = row.getCell(2);
    nameCell.value = data.employeeName;
    nameCell.alignment = { horizontal: "center", vertical: "middle" };
    const applicationCell = row.getCell(3);
    applicationCell.value = data.application;
    applicationCell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
    const taskCell = row.getCell(4);
    taskCell.value = data.taskDescription;
    taskCell.alignment = { horizontal: "left", vertical: "top", wrapText: true };
    const startCell = row.getCell(5);
    startCell.value = timeFraction(data.startMinute);
    startCell.numFmt = "h:mm AM/PM";
    startCell.alignment = { horizontal: "center", vertical: "middle" };
    const endCell = row.getCell(6);
    endCell.value = timeFraction(data.endMinute);
    endCell.numFmt = "h:mm AM/PM";
    endCell.alignment = { horizontal: "center", vertical: "middle" };
    const hoursCell = row.getCell(7);
    hoursCell.value = data.hours > 0 ? data.hours : "";
    hoursCell.numFmt = "0.00";
    hoursCell.alignment = { horizontal: "center", vertical: "middle" };
    const remarksCell = row.getCell(8);
    remarksCell.value = data.remarks;
    remarksCell.alignment = { horizontal: "left", vertical: "top", wrapText: true };
    const lineCount = Math.max(1, String(data.taskDescription || "").split("\n").length, String(data.remarks || "").split("\n").length);
    row.height = Math.min(409, Math.max(15, lineCount * 15));
  });
  const lastTableRow = Math.max(101, rows.length + 1);
  const table = sheet.getTable("OTMonitoring");
  if (table) {
    table.model.tableRef = `A1:H${lastTableRow}`;
    table.model.autoFilterRef = `A1:H${lastTableRow}`;
    table.model.headerRow = true;
    table.model.totalsRow = false;
    (table.model.columns || []).forEach((column) => { column.filterButton = true; });
    table.commit();
  }
  sheet.getCell("K2").value = { formula: `SUM(G2:G${lastTableRow})`, result: totalHours };
  const note = sheet.getCell("J3");
  note.value = "Validated DTR OT hours, not elapsed time.";
  note.font = { ...note.font, size: 9, italic: true, color: { argb: "FF665E52" } };
  note.alignment = { horizontal: "left", vertical: "middle" };
  workbook.calcProperties.fullCalcOnLoad = true;
  resetSheetView(sheet);
  fitSheetToPage(sheet);
  ensureWorkbookTheme(workbook);
  return workbook.xlsx.writeBuffer();
};

export const templateExists = async () => {
  try {
    await Promise.all([
      fs.access(templatePath("dtr-template.xlsx")),
      fs.access(templatePath("tasks-template.xlsx")),
      fs.access(templatePath("overtime-activity-template.xlsx"))
    ]);
    return true;
  } catch {
    return false;
  }
};

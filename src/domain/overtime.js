import { payrollRules } from "../constants/payroll.js";
import { defaultApplication } from "../constants/application.js";
import { isOvertimeRecord } from "./calculations.js";
import { isTasklessHoliday, taskText } from "./dailyRecords.js";

const excelCellLimit = 32767;
const truncationSuffix = "\n...[truncated]";

const textValue = (value) => typeof value === "string" ? value : "";

const truncateExcelText = (value) => {
  const text = textValue(value);
  if (text.length <= excelCellLimit) return text;
  return `${text.slice(0, excelCellLimit - truncationSuffix.length)}${truncationSuffix}`;
};

export const overtimeTotalMinutes = (record) => (
  ["regularOtMinutes", "nightDiffOtMinutes", "restDayMinutes", "restDayOtMinutes"]
    .reduce((total, key) => total + Math.max(0, Number(record?.[key] || 0)), 0)
);

export const overtimeEndMinute = (record) => {
  const clockOut = record?.clockOutMinute;
  if (typeof clockOut !== "number") return null;
  const clockIn = record?.clockInMinute;
  return record?.endsNextDay || (typeof clockIn === "number" && clockOut < clockIn)
    ? clockOut + 1440
    : clockOut;
};

export const overtimeActivityHours = (record) => {
  const savedHours = Math.floor(overtimeTotalMinutes(record) / 60);
  if (record?.dayType !== "REST_DAY") return savedHours;
  const start = overtimeStartMinute(record);
  const end = overtimeEndMinute(record);
  if (typeof start !== "number" || end === null) return savedHours;
  return Math.max(savedHours, Math.floor(Math.max(0, end - start) / 60));
};

export const isOvertimeActivityRecord = (record) => Boolean(record)
  && isOvertimeRecord(record)
  && !isTasklessHoliday(record);

export const overtimeStartMinute = (record) => {
  if (record?.dayType !== "WORKDAY") return record?.clockInMinute;
  if (typeof record?.clockInMinute !== "number") return payrollRules.standardShiftEndMinute;
  return record.clockInMinute + payrollRules.standardRegularMinutes + Math.max(0, Number(record.breakMinutes || 0));
};

export const overtimeEndsNextDay = (record) => {
  if (record?.endsNextDay) return true;
  const clockIn = record?.clockInMinute;
  const clockOut = record?.clockOutMinute;
  return typeof clockIn === "number" && typeof clockOut === "number" && clockOut < clockIn;
};

export const overtimeActivityRows = (period, profile) => {
  const employeeName = textValue(profile?.employeeName).trim();
  return (period?.dailyRecords || [])
    .filter(isOvertimeActivityRecord)
    .sort((left, right) => new Date(left.workDate).getTime() - new Date(right.workDate).getTime())
    .map((record) => ({
      workDate: record.workDate,
      employeeName,
      application: textValue(record.application).trim() || defaultApplication,
      taskDescription: truncateExcelText(taskText(record)),
      startMinute: overtimeStartMinute(record),
      endMinute: record.clockOutMinute ?? null,
      endsNextDay: overtimeEndsNextDay(record),
      hours: overtimeActivityHours(record),
      remarks: truncateExcelText(record.remarks)
    }));
};

export const overtimeActivityTotalHours = (rows) => rows.reduce((total, row) => total + row.hours, 0);

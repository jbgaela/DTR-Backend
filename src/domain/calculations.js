import { payrollRules } from "../constants/payroll.js";

const minutesInDay = 1440;

const normalizeEnd = (clockIn, clockOut, endsNextDay) => {
  if (clockIn === null || clockOut === null) return null;
  if (endsNextDay || clockOut <= clockIn) return clockOut + minutesInDay;
  return clockOut;
};

const overlap = (start, end, windowStart, windowEnd) => Math.max(0, Math.min(end, windowEnd) - Math.max(start, windowStart));

const nightOverlap = (start, end, nightStart, nightEnd) => {
  let result = 0;
  for (let day = Math.floor(start / minutesInDay) - 1; day <= Math.ceil(end / minutesInDay) + 1; day += 1) {
    const base = day * minutesInDay;
    const windowStart = base + nightStart;
    const windowEnd = nightEnd > nightStart ? base + nightEnd : base + minutesInDay + nightEnd;
    result += overlap(start, end, windowStart, windowEnd);
  }
  return result;
};

const automaticHours = (input, profile) => {
  const empty = { regularMinutes: 0, nightDiffMinutes: 0, regularOtMinutes: 0, nightDiffOtMinutes: 0, restDayMinutes: 0, restDayOtMinutes: 0, holidayMinutes: 0 };
  if (input.clockInMinute === null || input.clockOutMinute === null || input.dayType === "LEAVE" || input.dayType === "ABSENT") return empty;
  const end = normalizeEnd(input.clockInMinute, input.clockOutMinute, input.endsNextDay);
  const rawMinutes = Math.max(0, end - input.clockInMinute);
  const breakMinutes = Math.min(Math.max(0, input.breakMinutes || 0), rawMinutes);
  const workedMinutes = Math.max(0, rawMinutes - breakMinutes);
  const ndRaw = nightOverlap(input.clockInMinute, end, profile.nightStartMinute, profile.nightEndMinute);
  if (input.dayType === "HOLIDAY") return { ...empty, holidayMinutes: workedMinutes, nightDiffMinutes: Math.min(ndRaw, workedMinutes) };
  if (input.dayType === "REST_DAY") {
    const nd = Math.min(ndRaw, workedMinutes);
    const nonNd = Math.max(0, workedMinutes - nd);
    return { ...empty, nightDiffOtMinutes: nd, restDayMinutes: Math.min(nonNd, payrollRules.standardRegularMinutes), restDayOtMinutes: Math.max(0, nonNd - payrollRules.standardRegularMinutes) };
  }
  const regular = Math.min(workedMinutes, payrollRules.standardRegularMinutes);
  const overtime = Math.max(0, workedMinutes - payrollRules.standardRegularMinutes);
  const shiftEndAbsolute = input.clockInMinute <= profile.shiftEndMinute ? profile.shiftEndMinute : profile.shiftEndMinute + minutesInDay;
  const nightOt = Math.min(nightOverlap(shiftEndAbsolute, end, profile.nightStartMinute, profile.nightEndMinute), overtime);
  const nightRegular = Math.min(Math.max(0, ndRaw - nightOt), regular);
  return { ...empty, regularMinutes: regular, nightDiffMinutes: nightRegular, regularOtMinutes: Math.max(0, overtime - nightOt), nightDiffOtMinutes: nightOt };
};

export const calculateDailyHours = (input, profile) => {
  const automatic = automaticHours(input, profile);
  if (input.calculationMode !== "OVERRIDE" || !input.override) return automatic;
  const keys = Object.keys(automatic);
  return keys.reduce((result, key) => ({ ...result, [key]: Math.max(0, Number(input.override[key] ?? automatic[key])) }), {});
};

export const totalMinutes = (hours) => Object.values(hours).reduce((sum, value) => sum + Number(value || 0), 0);

export const minutesToHours = (minutes) => Number((Number(minutes || 0) / 60).toFixed(2));

export const isOvertimeRecord = (record) => record.regularOtMinutes + record.nightDiffOtMinutes + record.restDayMinutes + record.restDayOtMinutes > 0;

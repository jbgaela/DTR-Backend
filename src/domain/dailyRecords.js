export const hourBucketKeys = Object.freeze([
  "regularMinutes",
  "nightDiffMinutes",
  "regularOtMinutes",
  "nightDiffOtMinutes",
  "restDayMinutes",
  "restDayOtMinutes",
  "holidayMinutes"
]);

export const zeroHourBuckets = Object.freeze({
  regularMinutes: 0,
  nightDiffMinutes: 0,
  regularOtMinutes: 0,
  nightDiffOtMinutes: 0,
  restDayMinutes: 0,
  restDayOtMinutes: 0,
  holidayMinutes: 0
});

const taskTextOf = (task) => typeof task === "string" ? task : task?.text;

export const isBlankClock = (value) => value === null || value === undefined || (typeof value === "string" && value.trim() === "");

export const taskText = (record) => (record?.tasks || [])
  .map(taskTextOf)
  .filter((text) => typeof text === "string" && text.trim() !== "")
  .join("\n");

export const hasTaskText = (record) => (record?.tasks || [])
  .some((task) => {
    const text = taskTextOf(task);
    return typeof text === "string" && text.trim() !== "";
  });

export const isTasklessHoliday = (record) => record?.dayType === "HOLIDAY" && !hasTaskText(record);

export const isWorkedHoliday = (record) => record?.dayType === "HOLIDAY" && hasTaskText(record);

export const hasClockValue = (record) => !isBlankClock(record?.clockInMinute) || !isBlankClock(record?.clockOutMinute);

export const hasStoredHours = (record) => hourBucketKeys.some((key) => Number(record?.[key] || 0) > 0);

export const holidayNeedsReview = (record) => {
  if (record?.dayType !== "HOLIDAY") return false;
  if (isTasklessHoliday(record)) return hasClockValue(record) || hasStoredHours(record);
  return isBlankClock(record.clockInMinute) || isBlankClock(record.clockOutMinute);
};

export const normalizeHolidayHours = (record) => isTasklessHoliday(record) ? { ...record, ...zeroHourBuckets } : record;

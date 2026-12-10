const datePattern = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const legacyDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/;

export const parseDateOnly = (value) => {
  if (typeof value !== "string") throw new Error("INVALID_DATE");
  const isDisplayDate = datePattern.test(value);
  const match = isDisplayDate ? value.match(datePattern) : value.match(legacyDatePattern);
  if (!match) throw new Error("INVALID_DATE");
  const [, first, second, third] = match;
  const year = isDisplayDate ? Number(third) : Number(first);
  const month = isDisplayDate ? Number(first) : Number(second);
  const day = isDisplayDate ? Number(second) : Number(third);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw new Error("INVALID_DATE");
  return date;
};

export const formatDateOnly = (value) => {
  const date = value instanceof Date ? value : parseDateOnly(value);
  return `${String(date.getUTCMonth() + 1).padStart(2, "0")}/${String(date.getUTCDate()).padStart(2, "0")}/${date.getUTCFullYear()}`;
};

const longDate = (value) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" }).format(value instanceof Date ? value : parseDateOnly(value));
const longDateWithoutYear = (value) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric" }).format(value instanceof Date ? value : parseDateOnly(value));

export const formatPeriodLabel = (start, end) => {
  const startDate = start instanceof Date ? start : parseDateOnly(start);
  const endDate = end instanceof Date ? end : parseDateOnly(end);
  return startDate.getUTCFullYear() === endDate.getUTCFullYear()
    ? `${longDateWithoutYear(startDate)} - ${longDate(endDate)}`
    : `${longDate(startDate)} - ${longDate(endDate)}`;
};

export const formatPeriodShortLabel = (start, end) => {
  const startDate = start instanceof Date ? start : parseDateOnly(start);
  const endDate = end instanceof Date ? end : parseDateOnly(end);
  const month = (date) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long" }).format(date);
  const day = (date) => date.getUTCDate();
  const sameYear = startDate.getUTCFullYear() === endDate.getUTCFullYear();
  const sameMonth = sameYear && startDate.getUTCMonth() === endDate.getUTCMonth();
  if (sameMonth) return `${month(startDate)} ${day(startDate)} - ${day(endDate)}`;
  if (sameYear) return `${month(startDate)} ${day(startDate)} - ${month(endDate)} ${day(endDate)}`;
  return `${month(startDate)} ${day(startDate)}, ${startDate.getUTCFullYear()} - ${month(endDate)} ${day(endDate)}, ${endDate.getUTCFullYear()}`;
};

export const formatFilenameDate = (value) => formatDateOnly(value).replaceAll("/", "-");

export const todayInTimezone = (timezone, value = new Date()) => new Intl.DateTimeFormat("en-US", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(value);

export const semiMonthlyRangeForDate = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new Error("INVALID_DATE");
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  if (date.getUTCDate() <= 15) return { startDate: new Date(Date.UTC(year, month, 1)), endDate: new Date(Date.UTC(year, month, 15)) };
  return { startDate: new Date(Date.UTC(year, month, 16)), endDate: new Date(Date.UTC(year, month + 1, 0)) };
};

export const addDays = (date, amount) => {
  const result = new Date(date.getTime());
  result.setUTCDate(result.getUTCDate() + amount);
  return result;
};

export const listDates = (start, end) => {
  const dates = [];
  for (let date = new Date(start.getTime()); date <= end; date = addDays(date, 1)) dates.push(new Date(date.getTime()));
  return dates;
};

export const periodForRange = (startDate, endDate) => {
  if (!(startDate instanceof Date) || !(endDate instanceof Date) || startDate > endDate) throw new Error("INVALID_PERIOD");
  return { startDate, endDate };
};

export const dayOfWeekBit = (date) => 1 << date.getUTCDay();

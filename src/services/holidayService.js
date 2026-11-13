import Holidays from "date-holidays";
import { createRequire } from "node:module";
import { formatDateOnly, listDates, parseDateOnly } from "../domain/date.js";

const require = createRequire(import.meta.url);
const packageVersion = require("date-holidays/package.json").version;
const calendarVersion = `PH-NATIONAL-2026.1+DATE-HOLIDAYS-${packageVersion}`;
const proclamation1006 = "https://pco.gov.ph/issuances/proclamation-no-1006-declaring-the-regular-holidays-and-special-non-working-days-for-the-year-2026/";
const eidFitrProclamation = "https://pco.gov.ph/news_releases/palace-declares-march-20-regular-holiday-nationwide-for-eidl-fitr/";
const eidAdhaProclamation = "https://pco.gov.ph/news_releases/palace-declares-may-27-as-a-regular-holiday-for-eidl-adha-observance/";
const dateHolidaysSource = "https://www.npmjs.com/package/date-holidays";

const officialHolidays2026 = [
  { date: "2026-01-01", name: "New Year's Day", classification: "REGULAR", sourceUrl: proclamation1006 },
  { date: "2026-02-17", name: "Chinese New Year", classification: "SPECIAL_NON_WORKING", sourceUrl: proclamation1006 },
  { date: "2026-02-25", name: "EDSA People Power Revolution Anniversary", classification: "SPECIAL_WORKING", sourceUrl: proclamation1006 },
  { date: "2026-03-20", name: "Eid'l Fitr", classification: "REGULAR", sourceUrl: eidFitrProclamation },
  { date: "2026-04-02", name: "Maundy Thursday", classification: "REGULAR", sourceUrl: proclamation1006 },
  { date: "2026-04-03", name: "Good Friday", classification: "REGULAR", sourceUrl: proclamation1006 },
  { date: "2026-04-04", name: "Black Saturday", classification: "SPECIAL_NON_WORKING", sourceUrl: proclamation1006 },
  { date: "2026-04-09", name: "Araw ng Kagitingan", classification: "REGULAR", sourceUrl: proclamation1006 },
  { date: "2026-05-01", name: "Labor Day", classification: "REGULAR", sourceUrl: proclamation1006 },
  { date: "2026-05-27", name: "Eid'l Adha", classification: "REGULAR", sourceUrl: eidAdhaProclamation },
  { date: "2026-06-12", name: "Independence Day", classification: "REGULAR", sourceUrl: proclamation1006 },
  { date: "2026-08-21", name: "Ninoy Aquino Day", classification: "SPECIAL_NON_WORKING", sourceUrl: proclamation1006 },
  { date: "2026-08-31", name: "National Heroes Day", classification: "REGULAR", sourceUrl: proclamation1006 },
  { date: "2026-11-01", name: "All Saints' Day", classification: "SPECIAL_NON_WORKING", sourceUrl: proclamation1006 },
  { date: "2026-11-02", name: "All Souls' Day", classification: "SPECIAL_NON_WORKING", sourceUrl: proclamation1006 },
  { date: "2026-11-30", name: "Bonifacio Day", classification: "REGULAR", sourceUrl: proclamation1006 },
  { date: "2026-12-08", name: "Feast of the Immaculate Conception", classification: "SPECIAL_NON_WORKING", sourceUrl: proclamation1006 },
  { date: "2026-12-24", name: "Christmas Eve", classification: "SPECIAL_NON_WORKING", sourceUrl: proclamation1006 },
  { date: "2026-12-25", name: "Christmas Day", classification: "REGULAR", sourceUrl: proclamation1006 },
  { date: "2026-12-30", name: "Rizal Day", classification: "REGULAR", sourceUrl: proclamation1006 },
  { date: "2026-12-31", name: "Last Day of the Year", classification: "SPECIAL_NON_WORKING", sourceUrl: proclamation1006 }
];

const officialByYear = new Map([[2026, officialHolidays2026]]);
const asDate = (value) => value instanceof Date ? value : parseDateOnly(value);
const isNonWorking = (classification) => classification !== "SPECIAL_WORKING";

const packageCandidatesForYear = (holidayLibrary, year) => holidayLibrary.getHolidays(year).flatMap((holiday) => {
  let classification;
  if (holiday.type === "public") classification = "REGULAR";
  else if (holiday.type === "optional") classification = "SPECIAL_NON_WORKING";
  else if (holiday.type === "observance" && holiday.name.includes("EDSA Revolution Anniversary")) classification = "SPECIAL_WORKING";
  else return [];

  const isoDate = String(holiday.date).slice(0, 10);
  return [{
    date: formatDateOnly(parseDateOnly(isoDate)),
    name: holiday.name,
    classification,
    isNonWorking: isNonWorking(classification),
    source: "DATE_HOLIDAYS",
    sourceUrl: dateHolidaysSource
  }];
});

export const createHolidayService = ({ holidayLibrary = new Holidays("PH", undefined, undefined, { timezone: "Asia/Manila" }) } = {}) => {
  const packageCache = new Map();
  const packageHolidaysForYear = (year) => {
    if (!packageCache.has(year)) packageCache.set(year, packageCandidatesForYear(holidayLibrary, year));
    return packageCache.get(year);
  };
  const getCalendar = (startDate, endDate) => {
    const start = asDate(startDate);
    const end = asDate(endDate);
    const dateKeys = listDates(start, end).map(formatDateOnly);
    const years = [...new Set(dateKeys.map((date) => Number(date.slice(6))))].map((year) => ({
      year,
      status: officialByYear.has(year) ? "REVIEWED" : "ESTIMATE"
    }));
    const allowedDates = new Set(dateKeys);
    const holidays = years.flatMap(({ year }) => {
      const entries = officialByYear.get(year) ?? packageHolidaysForYear(year);
      return entries.map((holiday) => ({
        ...holiday,
        date: officialByYear.has(year) ? formatDateOnly(parseDateOnly(holiday.date)) : holiday.date,
        isNonWorking: holiday.isNonWorking ?? isNonWorking(holiday.classification),
        source: holiday.source ?? "OFFICIAL_PROCLAMATION"
      })).filter((holiday) => allowedDates.has(holiday.date));
    }).sort((left, right) => left.date.localeCompare(right.date));

    return {
      version: calendarVersion,
      status: years.every((year) => year.status === "REVIEWED") ? "REVIEWED" : "ESTIMATE",
      years,
      holidays
    };
  };

  return {
    getCalendar,
    findHoliday: (date) => {
      const key = formatDateOnly(asDate(date));
      return getCalendar(asDate(date), asDate(date)).holidays.find((holiday) => holiday.date === key) ?? null;
    }
  };
};
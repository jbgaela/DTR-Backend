import { parseDateOnly, semiMonthlyRangeForDate, todayInTimezone } from "../domain/date.js";
import { invalidPeriodRangeError, periodNotFoundError } from "../errors.js";
import { serializePeriod, serializeProfile } from "../models/serializers.js";

export const createPeriodService = ({ periodModel, profileModel, dailyRecordModel, holidayService, now = () => new Date() }) => {
  const withDailyRecords = async (period) => ({ ...period, dailyRecords: await dailyRecordModel.listByRange(period.startDate, period.endDate), holidayCalendar: holidayService?.getCalendar(period.startDate, period.endDate) });
  return {
  current: async ({ startDate, endDate } = {}) => {
    const profile = await profileModel.ensure();
    if ((startDate && !endDate) || (!startDate && endDate)) throw invalidPeriodRangeError();
    const currentDate = parseDateOnly(todayInTimezone(profile.timezone, now()));
    const defaultRange = semiMonthlyRangeForDate(currentDate);
    const periodStart = startDate || defaultRange.startDate;
    const periodEnd = endDate || defaultRange.endDate;
    if (periodStart > periodEnd) throw invalidPeriodRangeError();
    const period = await periodModel.ensureByRange(periodStart, periodEnd);
    const completePeriod = await withDailyRecords(period);
    return { period: serializePeriod(completePeriod), profile: serializeProfile(profile), holidayCalendar: completePeriod.holidayCalendar };
  },
  get: async (id) => {
    const period = await periodModel.findById(id);
    if (!period) throw periodNotFoundError();
    const profile = await profileModel.ensure();
    const completePeriod = await withDailyRecords(period);
    return { period: serializePeriod(completePeriod), profile: serializeProfile(profile), holidayCalendar: completePeriod.holidayCalendar };
  },
  find: async (id) => {
    const period = await periodModel.findById(id);
    if (!period) throw periodNotFoundError();
    return withDailyRecords(period);
  }
  };
};

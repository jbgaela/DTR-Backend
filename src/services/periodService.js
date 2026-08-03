import { parseDateOnly, todayInTimezone } from "../domain/date.js";
import { invalidPeriodRangeError, periodNotFoundError } from "../errors.js";
import { serializePeriod, serializeProfile } from "../models/serializers.js";

export const createPeriodService = ({ periodModel, profileModel }) => ({
  current: async ({ startDate, endDate } = {}) => {
    const profile = await profileModel.ensure();
    if ((startDate && !endDate) || (!startDate && endDate)) throw invalidPeriodRangeError();
    const currentDate = parseDateOnly(todayInTimezone(profile.timezone));
    const periodStart = startDate || currentDate;
    const periodEnd = endDate || startDate || currentDate;
    if (periodStart > periodEnd) throw invalidPeriodRangeError();
    const period = await periodModel.ensureByRange(periodStart, periodEnd);
    return { period: serializePeriod(period), profile: serializeProfile(profile) };
  },
  get: async (id) => {
    const period = await periodModel.findById(id);
    if (!period) throw periodNotFoundError();
    const profile = await profileModel.ensure();
    return { period: serializePeriod(period), profile: serializeProfile(profile) };
  },
  find: async (id) => {
    const period = await periodModel.findById(id);
    if (!period) throw periodNotFoundError();
    return period;
  }
});

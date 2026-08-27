import { payrollRules } from "../constants/payroll.js";
import { invalidPeriodError, regularHoursMinimumError } from "../errors.js";
import { serializeDailyRecord } from "../models/serializers.js";

export const createDailyRecordService = ({ periodService, profileModel, dailyRecordModel, calculator }) => ({
  preview: async (data) => calculator(data, await profileModel.ensure()),
  save: async ({ periodId, workDate, data }) => {
    const period = await periodService.find(periodId);
    if (workDate < period.startDate || workDate > period.endDate) throw invalidPeriodError();
    const { override: _override, tasks, ...recordData } = data;
    const profile = await profileModel.ensure();
    const hours = calculator(data, profile);
    if (data.dayType === "WORKDAY" && data.clockInMinute !== null && data.clockOutMinute !== null && hours.regularMinutes < payrollRules.standardRegularMinutes) throw regularHoursMinimumError();
    const record = await dailyRecordModel.save({ workDate, recordData, hours, tasks });
    return serializeDailyRecord(record);
  },
  remove: async ({ periodId, workDate }) => {
    await periodService.find(periodId);
    await dailyRecordModel.remove(workDate);
  }
});

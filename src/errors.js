import { messages } from "./constants/messages.js";

export class AppError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const invalidDateError = () => new AppError(400, "INVALID_DATE", messages.invalidDate);
export const periodNotFoundError = () => new AppError(404, "PERIOD_NOT_FOUND", messages.periodNotFound);
export const invalidPeriodError = () => new AppError(400, "INVALID_PERIOD", messages.invalidPeriod);
export const invalidPeriodRangeError = () => new AppError(400, "INVALID_PERIOD_RANGE", messages.invalidPeriodRange);
export const regularHoursMinimumError = () => new AppError(400, "REGULAR_HOURS_MINIMUM", messages.regularHoursMinimum);
export const workdayTimesRequiredError = ({ clockInMissing = false, clockOutMissing = false } = {}) => new AppError(400, "WORKDAY_TIMES_REQUIRED", messages.workdayTimesRequired, {
  ...(clockInMissing ? { clockInMinute: messages.workdayTimesRequired } : {}),
  ...(clockOutMissing ? { clockOutMinute: messages.workdayTimesRequired } : {})
});
export const holidayWorkdayConfirmationRequiredError = (calendarVersion, holidays) => new AppError(409, "HOLIDAY_WORKDAY_CONFIRMATION_REQUIRED", messages.holidayWorkdayConfirmationRequired, { calendarVersion, holidays });
export const holidayTasksRequiredError = () => new AppError(400, "HOLIDAY_TASKS_REQUIRED", messages.holidayTasksRequired, { tasks: messages.holidayTasksRequired });
export const holidayTimesRequiredError = ({ clockInMissing = false, clockOutMissing = false } = {}) => new AppError(400, "HOLIDAY_TIMES_REQUIRED", messages.holidayTimesRequired, {
  ...(clockInMissing ? { clockInMinute: messages.holidayTimesRequired } : {}),
  ...(clockOutMissing ? { clockOutMinute: messages.holidayTimesRequired } : {})
});
export const invalidCredentialsError = () => new AppError(401, "INVALID_CREDENTIALS", messages.invalidCredentials);
export const authenticationRequiredError = () => new AppError(401, "AUTHENTICATION_REQUIRED", messages.authenticationRequired);

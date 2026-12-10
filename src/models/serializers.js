import { formatDateOnly } from "../domain/date.js";
import { defaultApplication } from "../constants/application.js";
import { holidayNeedsReview, normalizeHolidayHours } from "../domain/dailyRecords.js";

const plain = (value) => value?.toObject ? value.toObject() : value;
export const serializeProfile = (profile) => { const value = plain(profile); const { _id, ...rest } = value; return { ...rest, createdAt: value.createdAt?.toISOString?.() || new Date().toISOString(), updatedAt: value.updatedAt?.toISOString?.() || new Date().toISOString() }; };

export const serializeDailyRecord = (record) => {
  const raw = plain(record);
  return {
    ...normalizeHolidayHours(raw),
    id: record.id || record._id,
    workDate: formatDateOnly(record.workDate),
    application: record.application || defaultApplication,
    holidayNeedsReview: holidayNeedsReview(raw),
    tasks: record.tasks?.map((task) => ({ id: task.id || task._id, position: task.position, text: task.text })) || []
  };
};

export const serializeLeave = (leave) => ({
  ...plain(leave), id: leave.id || leave._id,
  dateFiled: formatDateOnly(leave.dateFiled),
  fromDate: formatDateOnly(leave.fromDate),
  toDate: formatDateOnly(leave.toDate),
  numberOfDays: Number(leave.numberOfDays)
});

export const serializePeriod = (period) => ({
  id: period.id || period._id,
  startDate: formatDateOnly(period.startDate),
  endDate: formatDateOnly(period.endDate),
  dailyRecords: period.dailyRecords.map(serializeDailyRecord),
  leaveRequest: period.leaveRequest ? serializeLeave(period.leaveRequest) : null
});

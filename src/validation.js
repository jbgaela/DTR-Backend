import { z } from "zod";
import { defaultApplication } from "./constants/application.js";

const minute = z.number().int().min(0).max(1439).nullable();
const date = z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/);

export const profileSchema = z.object({
  employeeName: z.string().trim().min(1).max(160),
  employeeId: z.string().max(80),
  position: z.string().max(160),
  projectAssignment: z.string().max(160),
  validatorName: z.string().max(160),
  supervisorName: z.string().max(160),
  shiftStartMinute: z.number().int().min(0).max(1439),
  shiftEndMinute: z.number().int().min(0).max(1439),
  standardBreakMinutes: z.number().int().min(0).max(720),
  regularLimitMinutes: z.number().int().min(0).max(1440),
  nightStartMinute: z.number().int().min(0).max(1439),
  nightEndMinute: z.number().int().min(0).max(1439),
  workdayMask: z.number().int().min(0).max(127),
  timezone: z.string().min(1).max(64)
});

const dailyHoursFields = {
  dayType: z.enum(["WORKDAY", "REST_DAY", "HOLIDAY", "LEAVE", "ABSENT"]),
  clockInMinute: minute,
  clockOutMinute: minute,
  endsNextDay: z.boolean(),
  breakMinutes: z.number().int().min(0).max(720),
  calculationMode: z.enum(["AUTO", "OVERRIDE"]),
  override: z.record(z.string(), z.number().min(0)).optional()
};

export const dailyHoursPreviewSchema = z.object({
  ...dailyHoursFields,
  hasTasks: z.boolean().optional()
});

export const dailyRecordSchema = z.object({
  ...dailyHoursFields,
  application: z.string().trim().max(160).optional().transform((value) => value || defaultApplication),
  activity: z.string().max(160),
  accomplishmentType: z.string().max(80),
  accomplishmentStatus: z.string().max(80),
  hoursSpentMinutes: z.number().int().min(0).max(1440),
  remarks: z.string().max(10000),
  holidayAcknowledgement: z.object({ date, calendarVersion: z.string().min(1).max(120) }).optional(),
  tasks: z.array(z.string().trim().min(1).max(2000)).max(100)
});

export const leaveSchema = z.object({
  dateFiled: date,
  leaveType: z.enum(["VACATION", "SICK", "OTHER"]),
  fromDate: date,
  toDate: date,
  numberOfDays: z.number().positive().max(31),
  reason: z.string().trim().min(1).max(10000)
});

export const parseBody = (schema, body) => schema.parse(body);

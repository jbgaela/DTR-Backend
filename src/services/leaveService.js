import { parseDateOnly } from "../domain/date.js";
import { serializeLeave } from "../models/serializers.js";

export const createLeaveService = ({ periodService, leaveModel }) => ({
  save: async ({ periodId, data }) => {
    await periodService.find(periodId);
    const leave = await leaveModel.save({
      periodId,
      data: {
        ...data,
        dateFiled: parseDateOnly(data.dateFiled),
        fromDate: parseDateOnly(data.fromDate),
        toDate: parseDateOnly(data.toDate)
      }
    });
    return serializeLeave(leave);
  },
  remove: async (periodId) => {
    await periodService.find(periodId);
    await leaveModel.remove(periodId);
  }
});

import { randomUUID } from "node:crypto";
export const createLeaveModel = (Period) => ({
  save: async ({ periodId, data }) => { const period = await Period.findById(periodId); if (!period) return null; period.leaveRequest = { _id: period.leaveRequest?._id || randomUUID(), ...data }; await period.save(); return period.leaveRequest.toObject(); },
  remove: async (periodId) => { const result = await Period.updateOne({ _id: periodId }, { $set: { leaveRequest: null } }); return { count: result.modifiedCount }; }
});

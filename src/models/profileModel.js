const defaults = { employeeName: "", employeeId: "", position: "", projectAssignment: "", validatorName: "", supervisorName: "", shiftStartMinute: 420, shiftEndMinute: 960, standardBreakMinutes: 60, regularLimitMinutes: 480, nightStartMinute: 1320, nightEndMinute: 360, workdayMask: 62, timezone: "Asia/Manila" };
export const createProfileModel = (Profile) => ({
  ensure: () => Profile.findOneAndUpdate({ _id: "primary" }, { $setOnInsert: { _id: "primary", ...defaults } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean(),
  save: (data) => Profile.findOneAndUpdate({ _id: "primary" }, { $set: data, $setOnInsert: { _id: "primary" } }, { upsert: true, new: true }).lean()
});

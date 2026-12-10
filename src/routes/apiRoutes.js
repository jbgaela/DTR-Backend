import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";

export const createApiRouter = ({ health, profile, period, dailyRecord, leave, exportController, auth, loginLimiter = (_request, _response, next) => next() }) => {
  const router = Router();
  router.get("/health", asyncHandler(health.get));
  router.post("/auth/login", loginLimiter, auth.login);
  router.get("/auth/session", auth.session);
  router.post("/auth/logout", auth.logout);
  router.use(requireAuth);
  router.get("/profile", asyncHandler(profile.get));
  router.put("/profile", asyncHandler(profile.save));
  router.post("/daily-hours/preview", asyncHandler(dailyRecord.preview));
  router.get("/periods/current", asyncHandler(period.current));
  router.get("/periods/:id", asyncHandler(period.get));
  router.put("/periods/:id/days", asyncHandler(dailyRecord.save));
  router.delete("/periods/:id/days", asyncHandler(dailyRecord.remove));
  router.put("/periods/:id/days/:date", asyncHandler(dailyRecord.save));
  router.delete("/periods/:id/days/:date", asyncHandler(dailyRecord.remove));
  router.put("/periods/:id/leave", asyncHandler(leave.save));
  router.delete("/periods/:id/leave", asyncHandler(leave.remove));
  router.get("/periods/:id/export/dtr", asyncHandler(exportController.dtr));
  router.get("/periods/:id/export/accomplishments", asyncHandler(exportController.accomplishments));
  router.get("/periods/:id/export/overtime", asyncHandler(exportController.overtime));
  return router;
};

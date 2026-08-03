import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { createContainer } from "./container.js";
import { connectDatabase, disconnectDatabase, mongoModels } from "./db.js";
import { createAuthController } from "./controllers/authController.js";
import { createAuthService } from "./services/authService.js";
import { createErrorHandler } from "./middleware/errorHandler.js";
import { createApiRouter } from "./routes/apiRoutes.js";
import rateLimit from "express-rate-limit";

export const createApp = ({ container = createContainer() } = {}) => {
  const authService = createAuthService({ userModel: mongoModels.user });
  const app = express();
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  const auth = createAuthController({ authService });
  app.use("/api", createApiRouter({ ...container.controllers, auth, loginLimiter: rateLimit({ windowMs: 15 * 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false }) }));
  app.use(createErrorHandler());
  return { app, authService };
};

const runtime = createApp();
export const app = runtime.app;
export const startServer = async () => { await connectDatabase(); await runtime.authService.seedAdmin(); const port = Number(process.env.PORT || 3000); app.listen(port, "0.0.0.0", () => console.log(`DTR application listening on ${port}`)); };
if (process.env.NODE_ENV !== "test") startServer().catch((error) => { console.error(error); process.exitCode = 1; });
process.on("SIGTERM", () => disconnectDatabase().finally(() => process.exit(0)));
process.on("SIGINT", () => disconnectDatabase().finally(() => process.exit(0)));

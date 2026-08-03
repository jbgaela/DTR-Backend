import { asyncHandler } from "../middleware/asyncHandler.js";
import { messages } from "../constants/messages.js";
const cookieName = "dtr_session";
const options = () => ({ httpOnly: true, secure: process.env.COOKIE_SECURE === "true" || (process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false"), sameSite: "lax", maxAge: 8 * 60 * 60 * 1000, path: "/" });
export const createAuthController = ({ authService }) => ({
  login: asyncHandler(async (request, response) => { const result = await authService.login(request.body?.username, request.body?.password); response.cookie(cookieName, result.token, options()); response.json({ user: { username: result.username } }); }),
  session: asyncHandler(async (request, response) => { if (!request.cookies?.[cookieName]) return response.status(401).json({ error: { code: "AUTHENTICATION_REQUIRED", message: messages.authenticationRequired } }); response.json({ user: authService.session(request.cookies[cookieName]) }); }),
  logout: asyncHandler(async (_request, response) => { response.clearCookie(cookieName, options()); response.status(204).end(); })
});
export { cookieName };

import jwt from "jsonwebtoken";
import { authenticationRequiredError } from "../errors.js";
import { cookieName } from "../controllers/authController.js";
export const requireAuth = (request, _response, next) => { try { if (!request.cookies?.[cookieName]) throw authenticationRequiredError(); request.user = jwt.verify(request.cookies[cookieName], process.env.JWT_SECRET); next(); } catch (error) { next(error.name === "AppError" ? error : authenticationRequiredError()); } };

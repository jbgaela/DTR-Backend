import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { authenticationRequiredError, invalidCredentialsError } from "../errors.js";

const normalize = (value) => String(value || "").trim().toLowerCase();
const secret = () => { if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required"); return process.env.JWT_SECRET; };
export const createAuthService = ({ userModel }) => ({
  seedAdmin: async () => { const username = normalize(process.env.ADMIN_USERNAME); const password = process.env.ADMIN_PASSWORD; if (!username || !password) return null; const found = await userModel.findOne({ username }); if (found) return found; return userModel.create({ _id: randomUUID(), username, passwordHash: await bcrypt.hash(password, 12) }); },
  login: async (username, password) => { const user = await userModel.findOne({ username: normalize(username) }); if (!user || !(await bcrypt.compare(password || "", user.passwordHash))) throw invalidCredentialsError(); return { username: user.username, token: jwt.sign({ username: user.username }, secret(), { subject: user._id, expiresIn: "8h" }) }; },
  session: (token) => { try { const payload = jwt.verify(token, secret()); return { username: payload.username }; } catch { throw authenticationRequiredError(); } }
});

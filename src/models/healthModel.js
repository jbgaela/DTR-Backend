import { pingDatabase } from "../db.js";
export const createHealthModel = () => ({ ping: pingDatabase });

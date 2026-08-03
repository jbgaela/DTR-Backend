import { messages } from "../constants/messages.js";

const sendError = (response, status, code, message, fields) => response.status(status).json({ error: { code, message, ...(fields ? { fields } : {}) } });

export const createErrorHandler = ({ logger = console } = {}) => (error, _request, response, _next) => {
  if (error?.name === "ZodError") return sendError(response, 400, "VALIDATION_ERROR", error.issues[0]?.message || messages.serverError, error.issues);
  if (error?.name === "AppError") return sendError(response, error.status, error.code, error.message, error.fields);
  if (error?.code === "INVALID_DATE") return sendError(response, 400, "INVALID_DATE", messages.invalidDate);
  if (error?.code === "P2021") return sendError(response, 503, "DATABASE_SCHEMA_NOT_READY", messages.databaseSchemaNotReady);
  if (error?.code === 11000) return sendError(response, 409, "DUPLICATE_RESOURCE", messages.duplicateResource);
  if (error?.status) return sendError(response, error.status, "REQUEST_ERROR", error.message);
  logger.error(error);
  return sendError(response, 500, "SERVER_ERROR", messages.serverError);
};

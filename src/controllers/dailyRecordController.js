import { parseRequestDate } from "./helpers.js";
import { dailyRecordSchema, parseBody } from "../validation.js";

export const createDailyRecordController = ({ dailyRecordService }) => ({
  save: async (request, response) => response.json(await dailyRecordService.save({
    periodId: request.params.id,
    workDate: parseRequestDate(request.query.date || request.params.date),
    data: parseBody(dailyRecordSchema, request.body)
  })),
  remove: async (request, response) => {
    await dailyRecordService.remove({ periodId: request.params.id, workDate: parseRequestDate(request.query.date || request.params.date) });
    response.status(204).end();
  }
});

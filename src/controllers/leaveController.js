import { leaveSchema, parseBody } from "../validation.js";

export const createLeaveController = ({ leaveService }) => ({
  save: async (request, response) => response.json(await leaveService.save({ periodId: request.params.id, data: parseBody(leaveSchema, request.body) })),
  remove: async (request, response) => {
    await leaveService.remove(request.params.id);
    response.status(204).end();
  }
});

import { parseRequestDate } from "./helpers.js";

export const createPeriodController = ({ periodService }) => ({
  current: async (request, response) => {
    const legacyDate = request.query.date;
    const requestedStartDate = request.query.startDate || legacyDate;
    const requestedEndDate = request.query.endDate || legacyDate;
    const startDate = requestedStartDate ? parseRequestDate(requestedStartDate) : undefined;
    const endDate = requestedEndDate ? parseRequestDate(requestedEndDate) : undefined;
    response.json(await periodService.current({ startDate, endDate }));
  },
  get: async (request, response) => response.json(await periodService.get(request.params.id))
});

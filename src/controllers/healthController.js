export const createHealthController = ({ healthService }) => ({
  get: async (_request, response) => response.json(await healthService.check())
});

export const createHealthService = ({ healthModel, templateChecker }) => ({
  check: async () => {
    await healthModel.ping();
    return { status: "ok", templatesReady: await templateChecker() };
  }
});

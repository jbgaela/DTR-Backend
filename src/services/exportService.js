import { formatFilenameDate } from "../domain/date.js";

const exportDefinitions = {
  dtr: { prefix: "DTR", generate: "dtr" },
  accomplishments: { prefix: "Task_Accomplishments", generate: "accomplishments" }
};

export const createExportService = ({ periodService, profileModel, workbookGenerator }) => ({
  generate: async ({ periodId, kind }) => {
    const definition = exportDefinitions[kind];
    const period = await periodService.find(periodId);
    const profile = await profileModel.ensure();
    const buffer = definition.generate === "dtr"
      ? await workbookGenerator.dtr(period, profile)
      : await workbookGenerator.accomplishments(period);
    const start = formatFilenameDate(period.startDate);
    const end = formatFilenameDate(period.endDate);
    return {
      buffer,
      filename: `${definition.prefix}_${start}_to_${end}.xlsx`
    };
  }
});

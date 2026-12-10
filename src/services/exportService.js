import { formatFilenameDate, formatPeriodShortLabel } from "../domain/date.js";

const safeFilenamePart = (value) => {
  const text = String(value || "Employee").replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim();
  return text.slice(0, 120) || "Employee";
};

const exportDefinitions = {
  dtr: {
    generate: "dtr",
    filename: ({ start, end }) => `DTR_${start}_to_${end}.xlsx`
  },
  accomplishments: {
    generate: "accomplishments",
    filename: ({ start, end }) => `Task_Accomplishments_${start}_to_${end}.xlsx`
  },
  overtime: {
    generate: "overtime",
    filename: ({ period, profile }) => `Overtime Activity - ${safeFilenamePart(profile.employeeName)} - ${formatPeriodShortLabel(period.startDate, period.endDate)}.xlsx`
  }
};

export const createExportService = ({ periodService, profileModel, workbookGenerator }) => ({
  generate: async ({ periodId, kind }) => {
    const definition = exportDefinitions[kind];
    if (!definition) throw new Error("UNKNOWN_EXPORT_KIND");
    const period = await periodService.find(periodId);
    const profile = await profileModel.ensure();
    const builders = {
      dtr: () => workbookGenerator.dtr(period, profile),
      accomplishments: () => workbookGenerator.accomplishments(period),
      overtime: () => workbookGenerator.overtime(period, profile)
    };
    const buffer = await builders[definition.generate]();
    const start = formatFilenameDate(period.startDate);
    const end = formatFilenameDate(period.endDate);
    return {
      buffer,
      filename: definition.filename({ start, end, profile, period })
    };
  }
});

export const createExportController = ({ exportService }) => ({
  dtr: async (request, response) => sendWorkbook(response, await exportService.generate({ periodId: request.params.id, kind: "dtr" })),
  accomplishments: async (request, response) => sendWorkbook(response, await exportService.generate({ periodId: request.params.id, kind: "accomplishments" })),
  overtime: async (request, response) => sendWorkbook(response, await exportService.generate({ periodId: request.params.id, kind: "overtime" }))
});

const sendWorkbook = (response, workbook) => {
  const asciiFilename = workbook.filename.replace(/[^\x20-\x7E]/g, "_").replaceAll('"', "_");
  response.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  response.setHeader("Content-Disposition", `attachment; filename="${asciiFilename}"; filename*=UTF-8''${encodeURIComponent(workbook.filename)}`);
  response.send(workbook.buffer);
};

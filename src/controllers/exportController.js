export const createExportController = ({ exportService }) => ({
  dtr: async (request, response) => sendWorkbook(response, await exportService.generate({ periodId: request.params.id, kind: "dtr" })),
  accomplishments: async (request, response) => sendWorkbook(response, await exportService.generate({ periodId: request.params.id, kind: "accomplishments" }))
});

const sendWorkbook = (response, workbook) => {
  response.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  response.setHeader("Content-Disposition", `attachment; filename="${workbook.filename}"`);
  response.send(workbook.buffer);
};

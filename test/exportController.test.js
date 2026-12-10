import assert from "node:assert/strict";
import test from "node:test";
import { createExportController } from "../src/controllers/exportController.js";

const run = async (kind, filename) => {
  const headers = {};
  let body = null;
  const controller = createExportController({
    exportService: {
      generate: async ({ periodId, kind: requestedKind }) => {
        assert.equal(periodId, "period-1");
        assert.equal(requestedKind, kind);
        return { filename, buffer: Buffer.from("xlsx") };
      }
    }
  });
  const response = {
    setHeader: (name, value) => { headers[name] = value; },
    send: (value) => { body = value; }
  };
  await controller[kind]({ params: { id: "period-1" } }, response);
  return { headers, body };
};

test("overtime export sends an encoded company filename and the XLSX body", async () => {
  const { headers, body } = await run("overtime", "Overtime Activity - José - September 16 - 30.xlsx");

  assert.equal(headers["Content-Type"], "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.match(headers["Content-Disposition"], /filename="Overtime Activity - Jos_ - September 16 - 30\.xlsx"/);
  assert.match(headers["Content-Disposition"], /filename\*=UTF-8''Overtime%20Activity%20-%20Jos%C3%A9%20-%20September%2016%20-%2030\.xlsx/);
  assert.deepEqual(body, Buffer.from("xlsx"));
});

test("existing export kinds use the same response contract", async () => {
  const { headers } = await run("dtr", "DTR_09-16-2026_to_09-30-2026.xlsx");
  assert.match(headers["Content-Disposition"], /filename="DTR_09-16-2026_to_09-30-2026\.xlsx"/);
  assert.match(headers["Content-Disposition"], /filename\*=UTF-8''DTR_09-16-2026_to_09-30-2026\.xlsx/);
});

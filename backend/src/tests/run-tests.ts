import { test } from "node:test";
import assert from "node:assert";
import http from "http";
import app from "../app.js";

// Helper to make local request to test server
function makeRequest(
  server: http.Server,
  path: string,
  method: string = "GET",
  body?: string
): Promise<{ status: number; headers: http.IncomingHttpHeaders; data: string }> {
  const address = server.address() as any;
  const port = address.port;

  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        path,
        method,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": body ? Buffer.byteLength(body) : 0,
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          resolve({ status: res.statusCode || 0, headers: res.headers, data });
        });
      }
    );

    req.on("error", (err) => reject(err));
    if (body) req.write(body);
    req.end();
  });
}

test("QC & Vendor Quality Backend Test Suite", async (t) => {
  // Start server on random port
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));

  t.after(() => {
    server.close();
  });

  await t.test("GET /api/health - returns server status", async () => {
    const { status, data } = await makeRequest(server, "/api/health");
    assert.strictEqual(status, 200);
    const json = JSON.parse(data);
    assert.strictEqual(json.status, "ok");
    assert.ok(json.uptime);
  });

  await t.test("GET /api/vendors - returns seeded vendors list", async () => {
    const { status, data } = await makeRequest(server, "/api/vendors");
    assert.strictEqual(status, 200);
    const list = JSON.parse(data);
    assert.ok(Array.isArray(list));
    assert.ok(list.length > 0);
    assert.strictEqual(list[0].code, "ACME-01");
  });

  await t.test("POST /api/qc-inspections - records inspection result", async () => {
    const payload = JSON.stringify({
      inspection_number: "TEST-INSP-999",
      inspector: "Lead Auditor",
      status: "fail",
      qty_checked: 100,
      qty_passed: 70,
      qty_failed: 30,
      po_id: "po1",
      inspection_date: "2026-07-01",
    });

    const { status, data } = await makeRequest(server, "/api/qc-inspections", "POST", payload);
    assert.strictEqual(status, 201);
    const item = JSON.parse(data);
    assert.strictEqual(item.inspection_number, "TEST-INSP-999");
    assert.strictEqual(item.qty_failed, 30);
  });

  await t.test("POST /api/rejections - logs rejection tied to inspection", async () => {
    const payload = JSON.stringify({
      inspection_id: "i2",
      qty: 30,
      reason_code: "Structural weld defect",
      process_id: "pr1",
      product_id: "p1",
      vendor_id: "v1",
      status: "open",
    });

    const { status, data } = await makeRequest(server, "/api/rejections", "POST", payload);
    assert.strictEqual(status, 201);
    const item = JSON.parse(data);
    assert.strictEqual(item.qty, 30);
    assert.strictEqual(item.reason_code, "Structural weld defect");
  });

  await t.test("POST /api/debit-notes - creates note and PATCH resolves/updates note", async () => {
    // 1. Create debit note
    const payload = JSON.stringify({
      rejection_id: "r1",
      debit_note_number: "DN-TEST-999",
      amount: 600.0,
      status: "draft",
    });

    const { status, data } = await makeRequest(server, "/api/debit-notes", "POST", payload);
    assert.strictEqual(status, 201);
    const note = JSON.parse(data);
    assert.strictEqual(note.debit_note_number, "DN-TEST-999");

    // 2. Patch update
    const patchPayload = JSON.stringify({
      status: "issued",
      remarks: "Updated via automated test run.",
    });

    const { status: patchStatus, data: patchData } = await makeRequest(
      server,
      `/api/debit-notes/${note.id}`,
      "PATCH",
      patchPayload
    );
    assert.strictEqual(patchStatus, 200);
    const updatedNote = JSON.parse(patchData);
    assert.strictEqual(updatedNote.status, "issued");
    assert.strictEqual(updatedNote.remarks, "Updated via automated test run.");
  });

  await t.test("POST /api/reports/rejection-trends - returns formatted PDF stream", async () => {
    const payload = JSON.stringify({
      dateFrom: "2026-01-01",
      dateTo: "2026-12-31",
    });

    const { status, headers, data } = await makeRequest(server, "/api/reports/rejection-trends", "POST", payload);
    assert.strictEqual(status, 200);
    assert.strictEqual(headers["content-type"], "application/pdf");
    assert.ok(data.length > 0);
  });

  await t.test("POST /api/reports/debit-note-reconciliation - returns formatted Excel stream", async () => {
    const payload = JSON.stringify({
      status: "draft",
    });

    const { status, headers, data } = await makeRequest(server, "/api/reports/debit-note-reconciliation", "POST", payload);
    assert.strictEqual(status, 200);
    assert.strictEqual(
      headers["content-type"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    assert.ok(data.length > 0);
  });
});

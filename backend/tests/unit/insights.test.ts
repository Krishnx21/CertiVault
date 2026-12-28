import "../setup.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, createCanvas } from "@napi-rs/canvas";
import { extract, suggest, readable, supported } from "../../src/modules/documents/insights.engine.js";
import { DocumentModel } from "../../src/modules/documents/document.model.js";
import { insights } from "../../src/modules/documents/insights.js";
type Request = Parameters<typeof insights>[0];
type Response = Parameters<typeof insights>[1];

test("English OCR reads a synthetic scan without a remote service", async () => {
  const canvas = createCanvas(800, 160);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 800, 160);
  ctx.fillStyle = "black";
  ctx.font = "50px sans-serif";
  ctx.fillText("CERTIFICATE 2026", 30, 90);
  const image = await extract(canvas.toBuffer("image/png"), "image/png");
  assert.match(image.text, /2026/);
  const pdf = new PDFDocument();
  (pdf.beginPage(800, 160) as typeof ctx).drawImage(canvas, 0, 0);
  pdf.endPage();
  assert.match((await extract(pdf.close(), "application/pdf")).text, /2026/);
});

test("PDF extraction stops after three pages", async () => {
  const pdf = new PDFDocument();
  for (const word of ["One", "Two", "Three", "Hidden"]) {
    const page = pdf.beginPage(300, 100);
    page.font = "24px sans-serif";
    page.fillText(word, 10, 50);
    pdf.endPage();
  }
  const result = await extract(pdf.close(), "application/pdf");
  assert.equal(result.partial, true);
  assert.match(result.text, /Three/);
  assert.doesNotMatch(result.text, /Hidden/);
});

test("Ollama adapter accepts a suggestion and rejects unexpected verification fields", async t => {
  const sample = { summary: "Training course", category: "certificate", dates: [], issuer: "" };
  const fetchMock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: { content: JSON.stringify(sample) } }));
  assert.deepEqual(await suggest("Training course certificate", "test"), sample);
  fetchMock.mock.mockImplementation(async () =>
    Response.json({ message: { content: JSON.stringify({ ...sample, verified: true }) } }));
  await assert.rejects(suggest("Training course certificate", "test"));
});

test("all insight operations restrict lookup to the authenticated owner", async t => {
  const id = "a".repeat(24);
  const owner = "b".repeat(24);
  assert.equal(DocumentModel.schema.path("insights").options.select, false);
  t.mock.method(DocumentModel, "findOne", (query: unknown) => {
    assert.deepEqual(query, { _id: id, owner });
    return { select: async () => null };
  });
  for (const method of ["GET", "POST", "DELETE"]) {
    const req = { method, params: { id }, user: { userId: owner } } as unknown as Request;
    await assert.rejects(async () => insights(req, { set() {} } as unknown as Response, () => {}),
      /Document not found/);
  }
});

test("no inference for noisy OCR or low confidence", async t => {
  const call = t.mock.method(globalThis, "fetch", async () => { throw new Error("unexpected inference"); });
  const noise = "h E~= 8 p ia | ; £7 gi 4 Fa ow R&T J OEEERREANT 4 Shows S BA ea as 1";
  assert.equal(readable(noise), false);
  await assert.rejects(suggest(noise, "test"), /Low text quality/);
  await assert.rejects(suggest("Invoice for training course", "test", 32), /Low text quality/);
  assert.equal(call.mock.callCount(), 0);
});

test("reject invented invoice amounts, dates and categories", () => {
  const result = { category: "invoice" as const, summary: "Invoice for $7.00", dates: ["2023-09-01"], issuer: "" };
  assert.equal(supported("Invoice $17.00 2023-09-01", result), false);
  assert.equal(supported("Invoice $7.00 2023-09-02", result), false);
  assert.equal(supported("Training course $7.00 2023-09-01", result), false);
  assert.equal(supported("Invoice $7.00 2023-09-01", result), true);
});

test("the owner API suppresses cached and unsupported suggestions", async t => {
  const suggestion = { category: "invoice", summary: "Invoice for $7.00", dates: ["2023-09-01"], issuer: "" };
  const saved = { confidence: null, status: "ready", text: "Invoice total $7.00 dated 2023-09-01", suggestion, analysisVersion: 1 };
  t.mock.method(DocumentModel, "findOne", () => ({ select: async () => ({ insights: saved }) }));
  const req = { method: "GET", params: { id: "a".repeat(24) }, user: { userId: "b".repeat(24) } } as unknown as Request;
  async function read() {
    let output = "";
    await insights(req, { set() {}, json(value: unknown) { output = JSON.stringify(value); } } as unknown as Response, () => {});
    return JSON.parse(output).data;
  }
  assert.equal((await read()).suggestion, undefined);
  saved.analysisVersion = 2;
  assert.equal((await read()).validated, true);
  saved.text = "Certificate issued for this course on 2023-09-01";
  assert.equal((await read()).suggestion, undefined);
  saved.text = "h E~= 8 p ia | ; £7 gi 4 Fa ow R&T J OEEERREANT 4 Shows S BA ea as 1";
  const noisy = await read();
  assert.equal(noisy.text, undefined);
  assert.equal(noisy.suggestion, undefined);
  assert.equal(noisy.lowQuality, true);
});

test("do not combine unrelated numbers into a date or call a receipt an invoice", () => {
  const result = { category: "invoice" as const, summary: "Invoice dated 2023-09-01", dates: [], issuer: "" };
  assert.equal(supported("Invoice total 2023 units 09 and 01", result), false);
  assert.equal(supported("Receipt total $7.00 on 2023-09-01", result), false);
});

test("native PDF text with a missing OCR score stays readable", () => {
  const text = "Support Agent Project Presentation";
  assert.equal(readable(text, null), true);
  assert.equal(readable(text, 0), false);
  const result = { category: "other" as const, summary: text, issuer: "", dates: ["05.12.2026"] };
  assert.equal(supported(text + " 05.12.2026", result), true);
  assert.equal(supported(text + " 05-12-2026", result), false);
});

test("preserve a grounded summary while discarding invented metadata", async t => {
  const sample = { summary: "Support agent presentation", category: "invoice", dates: ["2023-01-01", "2026-01-01"], issuer: "Unknown company" };
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: { content: JSON.stringify(sample) } }));
  const text = "Support agent presentation dated 2026-01-01";
  assert.deepEqual(await suggest(text, "test"), {
    summary: sample.summary, category: "other", dates: ["2026-01-01"], issuer: "",
  });
  sample.summary = "Invoice for $7.00";
  await assert.rejects(suggest(text, "test"), /Unsupported details/);
});

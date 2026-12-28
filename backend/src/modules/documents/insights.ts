import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";
import { Queue, Worker } from "bullmq";
import { createBullMQConnection, redis } from "../../config/redis.js";
import { DocumentModel } from "./document.model.js";
import { getObjectBuffer, type StorageProvider } from "./storage.service.js";
import { ApiError } from "../../utils/ApiError.js";
import { extract, suggest, readable, supported } from "./insights.engine.js";

type Payload = { id: string; owner: string; run: string };
export type Insights = {
  run: string;
  started: Date;
  status: "pending" | "ready" | "failed";
  text?: string;
  partial?: boolean;
  confidence?: number | null;
  analysisVersion?: number;
  model?: string;
  suggestion?: Awaited<ReturnType<typeof suggest>>;
};
const name = "document-insights";
const lifetime = 5 * 60_000;
let queue: Queue | undefined;
const unavailable = () => new ApiError(503, "AI_UNAVAILABLE", "Check Redis and the AI worker.");

export const insights: RequestHandler = async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  const owner = req.user!.userId;
  const id = String(req.params.id);
  const filter = { _id: id, owner };
  const doc = /^[a-f0-9]{24}$/i.test(id) && await DocumentModel.findOne(filter).select("mimeType fileSize +insights");
  if (!doc) throw new ApiError(404, "NOT_FOUND", "Document not found");
  const current = doc.insights;
  const busy = current?.status === "pending" && Date.now() - current.started.getTime() < lifetime;
  if (req.method === "GET") {
    if (current?.status === "ready") {
      const text = current.text ?? "";
      const lowQuality = !readable(text, current.confidence);
      const stale = current.analysisVersion !== 2;
      const validated = !stale && !lowQuality && !!current.suggestion && supported(text, current.suggestion);
      res.json({ data: {
        status: "ready", stale, validated, lowQuality, partial: current.partial,
        text: lowQuality ? undefined : text,
        suggestion: validated ? current.suggestion : undefined,
      } });
      return;
    }
    res.json({ data: current?.status === "pending" && !busy ? { status: "expired" } : current ?? null });
    return;
  }
  if (req.method === "DELETE") {
    await DocumentModel.updateOne(filter, { $unset: { insights: 1 } }, { timestamps: false });
    res.sendStatus(204);
    return;
  }
  if (busy) { res.status(202).json({ data: current }); return; }
  if (!["image/jpeg", "image/png", "application/pdf"].includes(doc.mimeType) || doc.fileSize > 10 * 1024 ** 2)
    throw new ApiError(422, "UNSUPPORTED", "Choose a JPEG, PNG or PDF up to 10 MB.");
  const connection = createBullMQConnection();
  if (!connection || redis?.status !== "ready") throw unavailable();
  queue ??= new Queue(name, { connection });
  const run = randomUUID();
  const pending = { run, started: new Date(), status: "pending" };
  const claim = await DocumentModel.updateOne({ ...filter, "insights.run": current?.run ?? null },
    { $set: { insights: pending } }, { timestamps: false });
  if (!claim.matchedCount) throw new ApiError(409, "CHANGED", "Reopen the preview to refresh.");
  try {
    await queue.add("extract", { id, owner, run }, { jobId: run, removeOnComplete: true, removeOnFail: 20 });
  } catch {
    await DocumentModel.updateOne({ ...filter, "insights.run": run },
      current ? { $set: { insights: current } } : { $unset: { insights: 1 } }, { timestamps: false });
    throw unavailable();
  }
  res.status(202).json({ data: pending });
};

export function startInsightsWorker() {
  const worker = new Worker<Payload>(name, async ({ data: { id, owner, run } }) => {
    const filter = { _id: id, owner, "insights.run": run, "insights.status": "pending" } as const;
    const doc = await DocumentModel.findOne(filter).select("+insights");
    if (!doc?.insights || Date.now() - doc.insights.started.getTime() >= lifetime) return;
    try {
      const bytes = await getObjectBuffer(doc.storageKey, doc.storageProvider as StorageProvider);
      const result = await extract(bytes, doc.mimeType);
      const model = process.env.OLLAMA_MODEL || "qwen2.5:1.5b";
      const suggestion = await suggest(result.text, model, result.confidence).catch(() => undefined);
      await DocumentModel.updateOne(filter, { $set: { insights: {
        run, started: doc.insights.started, status: "ready", analysisVersion: 2, ...result, suggestion, model: suggestion ? model : undefined,
      } } }, { timestamps: false });
    } catch {
      await DocumentModel.updateOne(filter, { $set: { "insights.status": "failed" } }, { timestamps: false });
      throw new Error("Document extraction failed");
    }
  }, { connection: createBullMQConnection()!, concurrency: 1 });
  worker.on("error", () => console.error("Insights worker unavailable"));
  return worker;
}

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { api, type InsightResult } from "../api.js";
import "./InsightsPanel.css";

export function InsightsPanel({ id }: { id: string }) {
  const [result, setResult] = useState<InsightResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function read() {
      try {
        const { data } = await api.insights(id, "GET", controller.signal);
        if (controller.signal.aborted) return;
        setResult(data);
        setError("");
        if (data?.status === "pending") timer = window.setTimeout(read, 5000);
      } catch {
        if (!controller.signal.aborted) setError("Could not load insights.");
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    void read();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [id, refresh]);

  async function change(method: "POST" | "DELETE") {
    setBusy(true);
    setError("");
    try {
      const response = await api.insights(id, method);
      setResult(response?.data ?? null);
      setRefresh(n => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Try again later.");
      setBusy(false);
    }
  }

  const ai = result?.validated && !result.lowQuality && !result.stale ? result.suggestion : undefined;
  return <section className="insight-panel" aria-label="AI insights">
    <h3><Sparkles size={18} /> AI Insights</h3>
    <p>JPEG, PNG or PDF up to 10 MB. Analyze up to 3 pages and 6,000 characters with English OCR and local Ollama on the worker. Results are saved with your document and visible only to you.</p>
    {error && <p role="alert">{error} <button className="button ghost" onClick={() => setRefresh(n => n + 1)}>Refresh</button></p>}
    {result?.status === "pending" && <p role="status">Analysis queued or running. You can close this preview.</p>}
    {result?.status === "expired" && <p>Analysis timed out. Check the worker before retrying.</p>}
    {result?.status === "failed" && <p>Could not extract text. Use a readable PDF or a clear image up to 16 megapixels.</p>}
    {result?.status === "ready" && <>
      {result.partial && <strong>Partial document analyzed</strong>}
      {ai ? <>
        <strong>Suggested category · {ai.category}</strong>
        <p>{ai.summary}</p>
        {ai.issuer && <p>Issuer · {ai.issuer}</p>}
        {!!ai.dates.length && <p>Dates · {ai.dates.join(", ")}</p>}
        <small>Check suggestions against the original. Verification status is unchanged.</small>
      </> : <p role="status">{result.lowQuality
        ? "Too little readable text for a reliable summary. Try a clear, straight scan with English text."
        : result.stale || result.validated === undefined
        ? "This analysis predates the latest accuracy checks. Retry to analyze the original again."
        : "No reliable summary available. Review the extracted text or retry analysis."}</p>}
      {result.text && !result.lowQuality && result.validated !== undefined && <details><summary>Extracted text</summary><pre>{result.text}</pre></details>}
    </>}
    <div>
      {result?.status !== "pending" && <button type="button" className="button primary" disabled={busy} onClick={() => change("POST")}>{result ? "Retry analysis" : "Analyze document"}</button>}
      {result && result.status !== "pending" && <button type="button" className="button ghost" disabled={busy} onClick={() => change("DELETE")}>Clear insights</button>}
    </div>
  </section>;
}

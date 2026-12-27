import { useEffect, useState } from "react";
import { api } from "../api.js";
import type { Document } from "../types.js";

export type VaultAccessChoice = { documentScope: "all" | "selected"; documentIds: string[] };

export function VaultAccessPicker({ value, onChange }: {
  value: VaultAccessChoice; onChange: (value: VaultAccessChoice) => void;
}) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const first = await api.getDocuments({ page: 1, limit: 100 });
        const all = [...first.documents];
        for (let page = 2; page <= first.totalPages && active; page++) {
          const result = await api.getDocuments({ page, limit: 100 });
          all.push(...result.documents);
        }
        if (active) setDocuments(all);
      } catch { if (active) setError("Could not load your documents. Reopen the dialog to retry."); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, []);

  function toggle(id: string) {
    const ids = value.documentIds.includes(id)
      ? value.documentIds.filter(item => item !== id)
      : [...value.documentIds, id];
    onChange({ ...value, documentIds: ids });
  }
  const visible = documents.filter(doc => doc.title.toLowerCase().includes(search.toLowerCase()));
  return <fieldset className="vault-access-picker">
    <legend>Document access</legend>
    <label><input type="radio" name="document-scope" checked={value.documentScope === "all"}
      onChange={() => onChange({ ...value, documentScope: "all" })} />
      <span><strong>All documents</strong><small>Includes current and future documents.</small></span>
    </label>
    <label><input type="radio" name="document-scope" checked={value.documentScope === "selected"}
      onChange={() => onChange({ ...value, documentScope: "selected" })} />
      <span><strong>Selected documents</strong><small>Only the documents you choose.</small></span>
    </label>
    {value.documentScope === "selected" && <div className="vault-document-picker">
      <input className="input" placeholder="Search your documents" value={search}
        onChange={e => setSearch(e.target.value)} aria-label="Search your documents" />
      {loading ? <p>Loading documents…</p> : error ? <p role="alert">{error}</p> :
        visible.length === 0 ? <p>No matching documents.</p> :
        <div className="vault-document-options">{visible.map(doc =>
          <label key={doc._id}><input type="checkbox" checked={value.documentIds.includes(doc._id)}
            onChange={() => toggle(doc._id)} /><span>{doc.title}</span></label>
        )}</div>}
      {!loading && !error && value.documentIds.filter(id => !documents.some(doc => doc._id === id)).map(id =>
        <button type="button" className="button ghost" key={id} onClick={() => toggle(id)}>Remove unavailable document</button>
      )}
      <small>{value.documentIds.length} selected</small>
    </div>}
  </fieldset>;
}

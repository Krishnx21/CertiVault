import { useEffect, useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { api } from "../api.js";
import type { Document } from "../types.js";

export function SharedVerificationModal({ document, onClose }: { document: Document; onClose: () => void }) {
  const [details, setDetails] = useState<{ verificationStatus: string; verificationMethod?: string; verifiedAt?: string } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api.getVerification(document._id)
      .then(response => { if (active) setDetails(response.data); })
      .catch((err: Error) => { if (active) { setError(err.message || "Could not load verification details"); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [document._id]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Verification details" onMouseDown={event => event.stopPropagation()}>
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close"><X size={19} /></button>
        <div className="modal-heading">
          <div className="modal-mark"><ShieldCheck /></div>
          <div><h2>Verification details</h2><p>{document.title}</p></div>
        </div>
        <div className="document-preview-content">
          {loading ? <p role="status">Loading verification…</p> : (
            <div className="document-info-grid">
              <div className="info-item"><label>Status</label><span className={`status ${details?.verificationStatus || document.status}`}><i />{details?.verificationStatus || document.status}</span></div>
              {details?.verificationMethod && <div className="info-item"><label>Method</label><span>{details.verificationMethod}</span></div>}
              {details?.verifiedAt && <div className="info-item"><label>Verified</label><span>{new Date(details.verifiedAt).toLocaleDateString()}</span></div>}
            </div>
          )}
          {error && <p role="status">{error}. Showing the document status when available.</p>}
          <p className="view-only-note">Verification details are read-only for shared vault members.</p>
        </div>
        <div className="modal-actions"><button className="button primary" onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}

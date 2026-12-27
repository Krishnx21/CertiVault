import { useState } from "react";
import { X, Eye } from "lucide-react";
import { api } from "../api.js";
import type { VaultMember } from "../types.js";
import { VaultAccessPicker, type VaultAccessChoice } from "./VaultAccessPicker.js";

interface Props {
  onClose: () => void;
  onSuccess: () => void;
  member?: VaultMember;
}

export function AddMemberModal({ onClose, onSuccess, member }: Props) {
  const [email, setEmail] = useState(member?.memberEmail ?? "");
  const [access, setAccess] = useState<VaultAccessChoice>({
    documentScope: member ? (member.documentScope ?? "all") : "selected",
    documentIds: member?.documentIds ?? [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!member && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address."); return;
    }
    if (access.documentScope === "selected" && !access.documentIds.length) {
      setError("Select at least one document."); return;
    }
    setLoading(true);
    try {
      const data = { ...access, documentIds: access.documentScope === "all" ? [] : access.documentIds };
      if (member) await api.updateVaultMemberAccess(member._id, data);
      else await api.inviteVaultMember({ memberEmail: email.trim().toLowerCase(), role: "viewer", ...data });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save access.");
    } finally { setLoading(false); }
  }

  return <div className="modal-backdrop vault-access-backdrop" onClick={onClose}>
    <div className="vault-access-dialog" role="dialog" aria-modal="true" aria-labelledby="vault-access-title"
      onClick={e => e.stopPropagation()}>
      <div className="vault-access-heading">
        <h2 id="vault-access-title">{member ? "Edit document access" : "Invite a viewer"}</h2>
        <button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>
      <form onSubmit={submit}>
        <label className="vault-email-label">Email address
          <input className="input" type="email" required value={email} readOnly={!!member}
            placeholder="colleague@example.com" onChange={e => setEmail(e.target.value)} />
        </label>
        <p className="vault-viewer-note"><Eye size={16} /> Viewer · View only</p>
        <VaultAccessPicker value={access} onChange={setAccess} />
        {error && <p role="alert" className="upload-error">{error}</p>}
        <div className="vault-access-actions">
          <button type="button" className="button ghost" onClick={onClose} disabled={loading}>Cancel</button>
          <button type="submit" className="button primary" disabled={loading}>
            {loading ? "Saving…" : member ? "Save access" : "Send invite"}
          </button>
        </div>
      </form>
    </div>
  </div>;
}

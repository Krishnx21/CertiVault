import { ShieldCheck } from "lucide-react";
import { VaultIllustration } from "./VaultIllustration.js";

export function AuthShowcase() {
  return (
    <aside className="auth-showcase" aria-label="About CertiVault">
      <div className="auth-showcase-brand"><span className="brand-mark"><ShieldCheck size={21} /></span> CertiVault</div>
      <div className="auth-showcase-content">
        <VaultIllustration />
        <p className="showcase-eyebrow">DOCUMENT TRUST WORKSPACE</p>
        <h2>Keep important documents in trusted hands.</h2>
        <p>Organize, verify and share your documents from one secure workspace.</p>
      </div>
      <div className="auth-showcase-footer"><ShieldCheck size={16} /> Built for document integrity</div>
    </aside>
  );
}

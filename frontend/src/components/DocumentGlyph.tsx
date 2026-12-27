import { useState } from "react";
import { FileArchive, FileImage, FileText, File } from "lucide-react";
import type { Document } from "../types.js";

export function DocumentGlyph({ document, size = 48 }: { document: Document; size?: number }) {
  const [failed, setFailed] = useState(false);
  const mime = document.mimeType || "";
  const Icon = mime.startsWith("image/") ? FileImage
    : mime.includes("zip") ? FileArchive
    : mime.includes("pdf") || mime.includes("word") || mime.includes("document") ? FileText : File;
  const kind = mime.startsWith("image/") ? "image" : mime.includes("zip") ? "archive" : "text";
  return document.thumbnailUrl && !failed ? (
    <img className="document-glyph" src={document.thumbnailUrl} alt="" onError={() => setFailed(true)}
      style={{ width: size, height: size, objectFit: "cover" }} />
  ) : (
    <span className={`document-glyph document-glyph-${kind}`} style={{ width: size, height: size }} aria-hidden="true">
      <Icon size={Math.round(size * .48)} strokeWidth={1.7} />
    </span>
  );
}

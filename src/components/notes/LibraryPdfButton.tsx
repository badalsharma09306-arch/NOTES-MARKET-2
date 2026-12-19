"use client";

import { useState } from "react";
import { Download, Eye, Loader2 } from "lucide-react";

export function LibraryPdfButton({
  noteId,
  mode,
}: {
  noteId: string;
  mode: "view" | "download";
}) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/notes/${noteId}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ download: mode === "download" }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Unable to access PDF.");
        return;
      }
      if (mode === "download") {
        const a = document.createElement("a");
        a.href = data.signedUrl;
        a.download = data.fileName || "notes.pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        window.open(data.signedUrl, "_blank", "noopener,noreferrer");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className={
        mode === "view"
          ? "gradient-bg inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white"
          : "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
      }
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : mode === "view" ? (
        <Eye className="h-3.5 w-3.5" />
      ) : (
        <Download className="h-3.5 w-3.5" />
      )}
      {mode === "view" ? "View PDF" : "Download"}
    </button>
  );
}

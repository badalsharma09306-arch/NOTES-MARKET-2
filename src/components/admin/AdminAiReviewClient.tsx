"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Trash2, XCircle } from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { NoteAiVerification, VerificationStatus } from "@/types/database";
import { VerificationBadge } from "@/components/ui/Badge";

export interface ReviewItem {
  id: string;
  title: string;
  subject: string;
  course: string;
  semester: string;
  university: string;
  verification_status: VerificationStatus;
  created_at: string;
  uploader?: { full_name: string; email: string } | null;
  ai?: NoteAiVerification | null;
}

export function AdminAiReviewClient({ items }: { items: ReviewItem[] }) {
  const router = useRouter();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleOverride = async (
    noteId: string,
    decision: "APPROVED" | "REJECTED"
  ) => {
    setBusyId(noteId);
    try {
      const res = await fetch("/api/admin/override", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteId,
          decision,
          reason:
            reasons[noteId]?.trim() ||
            `Admin manual ${decision.toLowerCase()} decision`,
        }),
      });
      if (res.ok) {
        router.refresh();
      } else {
        const d = await res.json();
        alert(d.error || "Override failed.");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (noteId: string) => {
    if (!confirm("Permanently delete this note and its PDF?")) return;
    setBusyId(noteId);
    try {
      const res = await fetch("/api/admin/moderate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_note", noteId }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        No notes currently pending or flagged for review.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <div
          key={item.id}
          className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <VerificationBadge status={item.verification_status} />
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {item.subject}
                </span>
                {item.ai && (
                  <span className="rounded-md bg-violet-50 px-2 py-0.5 text-xs font-bold text-violet-700">
                    Score: {item.ai.relevance_score}/100
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-lg font-bold text-slate-900">
                {item.title}
              </h3>
              <p className="text-xs text-slate-500">
                {item.university} • {item.course} ({item.semester}) • Uploaded by{" "}
                {item.uploader?.full_name || "Student"} on{" "}
                {formatDate(item.created_at)}
              </p>
            </div>
          </div>

          {item.ai && (
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs space-y-2">
              <p className="font-semibold text-slate-800">
                AI Reason: <span className="font-normal">{item.ai.reason}</span>
              </p>
              <p className="text-slate-600">
                <span className="font-semibold text-slate-800">Summary:</span>{" "}
                {item.ai.content_summary}
              </p>
              {item.ai.irrelevant_topics.length > 0 && (
                <p className="text-rose-700">
                  <span className="font-semibold">Irrelevant Topics:</span>{" "}
                  {item.ai.irrelevant_topics.join(", ")}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={reasons[item.id] || ""}
              onChange={(e) =>
                setReasons((prev) => ({ ...prev, [item.id]: e.target.value }))
              }
              placeholder="Admin override note / reason (optional)"
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs focus:border-violet-500 focus:outline-none"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => handleOverride(item.id, "APPROVED")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                {busyId === item.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Approve &amp; Publish
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => handleOverride(item.id, "REJECTED")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => handleDelete(item.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

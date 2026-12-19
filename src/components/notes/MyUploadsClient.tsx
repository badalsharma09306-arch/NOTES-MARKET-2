"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Edit3,
  ExternalLink,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDate, formatINR } from "@/lib/utils";
import type { Note } from "@/types/database";
import { VerificationBadge } from "@/components/ui/Badge";

export function MyUploadsClient({ initialNotes }: { initialNotes: Note[] }) {
  const router = useRouter();
  const [notes, setNotes] = useState<Note[]>(initialNotes);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editIsFree, setEditIsFree] = useState(true);
  const [editPrice, setEditPrice] = useState("0");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const startEdit = (note: Note) => {
    setEditingId(note.id);
    setEditTitle(note.title);
    setEditDesc(note.description);
    setEditIsFree(note.is_free);
    setEditPrice(String(note.price));
    setFeedback(null);
  };

  const saveEdit = async (noteId: string) => {
    setBusyId(noteId);
    setFeedback(null);
    try {
      const supabase = createClient();
      const priceNum = editIsFree ? 0 : Math.max(1, Number(editPrice) || 1);
      const { error } = await supabase
        .from("notes")
        .update({
          title: editTitle.trim(),
          description: editDesc.trim(),
          is_free: editIsFree,
          price: priceNum,
        })
        .eq("id", noteId);

      if (error) {
        setFeedback(`Update failed: ${error.message}`);
        return;
      }

      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? {
                ...n,
                title: editTitle.trim(),
                description: editDesc.trim(),
                is_free: editIsFree,
                price: priceNum,
              }
            : n
        )
      );
      setEditingId(null);
      setFeedback("Note updated. You can resubmit for AI verification if needed.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const resubmitVerification = async (noteId: string) => {
    setBusyId(noteId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/notes/${noteId}/verify`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Verification failed.");
        return;
      }
      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? {
                ...n,
                verification_status: data.verification_status,
                is_published: data.is_published,
              }
            : n
        )
      );
      setFeedback(`AI Verification completed: ${data.verification_status}`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const deleteNote = async (note: Note) => {
    if (!confirm(`Delete "${note.title}" permanently?`)) return;
    setBusyId(note.id);
    setFeedback(null);
    try {
      const supabase = createClient();
      await supabase.storage.from("notes-pdfs").remove([note.file_path]);
      const { error } = await supabase.from("notes").delete().eq("id", note.id);
      if (error) {
        setFeedback(`Delete failed: ${error.message}`);
        return;
      }
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <div className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-xs font-semibold text-violet-800">
          {feedback}
        </div>
      )}

      {notes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-bold text-slate-800">No uploads yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Upload your first study PDF to get AI verified and start earning.
          </p>
          <Link
            href="/upload"
            className="gradient-bg mt-4 inline-block rounded-xl px-5 py-2.5 text-xs font-bold text-white"
          >
            Upload Notes
          </Link>
        </div>
      ) : (
        notes.map((note) => (
          <div
            key={note.id}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
          >
            {editingId === note.id ? (
              <div className="space-y-3">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                />
                <textarea
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={editIsFree}
                      onChange={(e) => setEditIsFree(e.target.checked)}
                    />
                    Free Note
                  </label>
                  {!editIsFree && (
                    <input
                      type="number"
                      min={1}
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      className="w-28 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => saveEdit(note.id)}
                    disabled={busyId === note.id}
                    className="gradient-bg inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <VerificationBadge status={note.verification_status} />
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {note.subject}
                    </span>
                    <span className="text-xs font-bold text-violet-700">
                      {note.is_free ? "FREE" : formatINR(Number(note.price))}
                    </span>
                  </div>
                  <h3 className="truncate text-base font-bold text-slate-900">
                    {note.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Uploaded {formatDate(note.created_at)} •{" "}
                    {note.downloads_count} downloads •{" "}
                    {Number(note.average_rating).toFixed(1)}★ ({note.reviews_count})
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href={`/verification/${note.id}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    AI Report
                  </Link>
                  {note.is_published && (
                    <Link
                      href={`/notes/${note.id}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      View
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => resubmitVerification(note.id)}
                    disabled={busyId === note.id}
                    className="inline-flex items-center gap-1 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100"
                  >
                    {busyId === note.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Re-verify
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(note)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNote(note)}
                    disabled={busyId === note.id}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}

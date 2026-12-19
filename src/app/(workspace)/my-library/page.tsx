import Link from "next/link";
import { Bot } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import type { Note } from "@/types/database";
import { LibraryPdfButton } from "@/components/notes/LibraryPdfButton";

export default async function MyLibraryPage() {
  const session = await requireSession();
  const supabase = await createClient();

  const [{ data: purchases }, { data: downloads }] = await Promise.all([
    supabase
      .from("purchases")
      .select(
        "id, created_at, note:notes(id, title, subject, university, course, semester)"
      )
      .eq("buyer_id", session.userId)
      .eq("status", "PAID")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("downloads")
      .select(
        "id, downloaded_at, note:notes(id, title, subject, university, course, semester)"
      )
      .eq("user_id", session.userId)
      .order("downloaded_at", { ascending: false })
      .limit(50),
  ]);

  const purchasedNotes: Note[] = [];
  const seen = new Set<string>();

  for (const p of purchases || []) {
    const n = (Array.isArray(p.note) ? p.note[0] : p.note) as unknown as Note | null;
    if (n && !seen.has(n.id)) {
      seen.add(n.id);
      purchasedNotes.push(n);
    }
  }

  const freeNotes: { note: Note; accessedAt: string }[] = [];
  for (const d of downloads || []) {
    const n = (Array.isArray(d.note) ? d.note[0] : d.note) as unknown as Note | null;
    if (n && !seen.has(n.id)) {
      seen.add(n.id);
      freeNotes.push({ note: n, accessedAt: d.downloaded_at });
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">My Library</h1>
      <p className="mt-1 text-sm text-slate-600">
        Access your purchased PDFs and downloaded free study material via
        secure signed links.
      </p>

      {/* Purchased Notes */}
      <section className="mt-8">
        <h2 className="text-lg font-bold text-slate-900">
          Purchased Notes ({purchasedNotes.length})
        </h2>
        {purchasedNotes.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {purchasedNotes.map((note) => (
              <div
                key={note.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
              >
                <div>
                  <span className="rounded-md bg-violet-50 px-2 py-0.5 text-xs font-bold text-violet-700">
                    {note.subject}
                  </span>
                  <h3 className="mt-2 text-base font-bold text-slate-900">
                    {note.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {note.university} • {note.course} • {note.semester}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <LibraryPdfButton noteId={note.id} mode="view" />
                  <LibraryPdfButton noteId={note.id} mode="download" />
                  <Link
                    href={`/assistant?noteId=${note.id}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-700"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    AI Study
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            No purchased notes yet.
          </div>
        )}
      </section>

      {/* Free Downloaded Notes */}
      <section className="mt-8">
        <h2 className="text-lg font-bold text-slate-900">
          Free &amp; Recently Accessed Notes ({freeNotes.length})
        </h2>
        {freeNotes.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {freeNotes.map(({ note, accessedAt }) => (
              <div
                key={note.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                      {note.subject}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Accessed {formatDate(accessedAt)}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-slate-900">
                    {note.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {note.university} • {note.course}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <LibraryPdfButton noteId={note.id} mode="view" />
                  <LibraryPdfButton noteId={note.id} mode="download" />
                  <Link
                    href={`/assistant?noteId=${note.id}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-700"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    AI Study
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            No downloaded free notes yet.{" "}
            <Link href="/explore" className="font-semibold text-violet-700">
              Explore Notes
            </Link>
            .
          </div>
        )}
      </section>
    </>
  );
}

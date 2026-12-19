import Link from "next/link";
import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { NoteWithDetails } from "@/types/database";
import { NoteCard } from "@/components/notes/NoteCard";

export default async function FavoritesPage() {
  const session = await requireSession();
  const supabase = await createClient();

  const { data } = await supabase
    .from("favorites")
    .select(
      "id, note:notes(id, uploader_id, title, description, university, course, semester, subject, is_free, price, page_count, verification_status, average_rating, downloads_count, created_at, uploader:profiles!notes_uploader_id_fkey(id, full_name, avatar_url, university, course))"
    )
    .eq("user_id", session.userId)
    .order("created_at", { ascending: false })
    .limit(40);

  const notes = (data || [])
    .map((f) => (Array.isArray(f.note) ? f.note[0] : f.note))
    .filter(Boolean) as unknown as NoteWithDetails[];

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">Saved Favorites</h1>
      <p className="mt-1 text-sm text-slate-600">
        Notes you bookmarked for quick exam revision.
      </p>

      {notes.length > 0 ? (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {notes.map((n) => (
            <NoteCard key={n.id} note={n} />
          ))}
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          You have no saved favorites yet.{" "}
          <Link href="/explore" className="font-semibold text-violet-700">
            Explore Notes
          </Link>
          .
        </div>
      )}
    </>
  );
}

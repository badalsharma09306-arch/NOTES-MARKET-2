import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { NoteAiVerification } from "@/types/database";
import { VerificationProgressClient } from "@/components/notes/VerificationProgressClient";

export default async function VerificationResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ autostart?: string }>;
}) {
  const { id } = await params;
  const { autostart } = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();

  const { data: note } = await supabase
    .from("notes")
    .select("id, title, uploader_id, verification_status, is_published, page_count")
    .eq("id", id)
    .single();

  if (!note) {
    notFound();
  }

  if (note.uploader_id !== session.userId && !session.isAdmin) {
    notFound();
  }

  const { data: reportRow } = await supabase
    .from("notes_ai_verification")
    .select("*")
    .eq("note_id", id)
    .maybeSingle();

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Link
        href="/my-uploads"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-violet-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Uploads
      </Link>

      <VerificationProgressClient
        noteId={note.id}
        noteTitle={note.title}
        initialStatus={note.verification_status}
        initialPublished={note.is_published}
        initialPageCount={note.page_count}
        initialReport={(reportRow as NoteAiVerification) || null}
        autoStart={autostart === "1"}
      />
    </div>
  );
}

import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { AssistantClient } from "@/components/assistant/AssistantClient";

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ noteId?: string }>;
}) {
  const { noteId } = await searchParams;
  const session = await requireSession();
  const supabase = await createClient();

  const [{ data: myUploads }, { data: purchased }, { data: freePublished }] =
    await Promise.all([
      supabase
        .from("notes")
        .select("id, title, subject")
        .eq("uploader_id", session.userId)
        .limit(50),
      supabase
        .from("purchases")
        .select("note:notes(id, title, subject)")
        .eq("buyer_id", session.userId)
        .eq("status", "PAID")
        .limit(50),
      supabase
        .from("notes")
        .select("id, title, subject")
        .eq("is_published", true)
        .eq("is_free", true)
        .limit(20),
    ]);

  const map = new Map<string, { id: string; title: string; subject: string }>();

  for (const n of myUploads || []) {
    map.set(n.id, n);
  }
  for (const p of purchased || []) {
    const n = Array.isArray(p.note) ? p.note[0] : p.note;
    if (n) map.set(n.id, n);
  }
  for (const n of freePublished || []) {
    if (!map.has(n.id)) map.set(n.id, n);
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">AI Study Assistant</h1>
      <p className="mt-1 text-sm text-slate-600">
        Powered by Gemini AI. Summarize notes, generate MCQs &amp; important
        exam questions, or ask anything grounded in your PDFs.
      </p>

      <div className="mt-6">
        <AssistantClient
          notes={Array.from(map.values())}
          initialNoteId={noteId}
        />
      </div>
    </>
  );
}

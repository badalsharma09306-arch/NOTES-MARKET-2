import Link from "next/link";
import { FileUp } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Note } from "@/types/database";
import { MyUploadsClient } from "@/components/notes/MyUploadsClient";

export default async function MyUploadsPage() {
  const session = await requireSession();
  const supabase = await createClient();

  const { data } = await supabase
    .from("notes")
    .select(
      "id, title, description, subject, is_free, price, file_path, verification_status, is_published, average_rating, reviews_count, downloads_count, created_at"
    )
    .eq("uploader_id", session.userId)
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Uploads</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your uploaded notes, inspect AI verification reports, or
            resubmit after edits.
          </p>
        </div>
        <Link
          href="/upload"
          className="gradient-bg inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
        >
          <FileUp className="h-4 w-4" />
          Upload New PDF
        </Link>
      </div>

      <div className="mt-6">
        <MyUploadsClient initialNotes={(data as unknown as Note[]) || []} />
      </div>
    </>
  );
}

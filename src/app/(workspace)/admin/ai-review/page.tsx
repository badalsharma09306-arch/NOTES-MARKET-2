import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/server";
import {
  AdminAiReviewClient,
  type ReviewItem,
} from "@/components/admin/AdminAiReviewClient";

export default async function AdminAiReviewPage() {
  const session = await requireSession();
  if (!session.isAdmin) {
    redirect("/dashboard");
  }

  const admin = createAdminClient();
  const { data } = await admin
    .from("notes")
    .select(
      "id, title, subject, course, semester, university, verification_status, created_at, uploader:profiles!notes_uploader_id_fkey(full_name, email), ai:notes_ai_verification(*)"
    )
    .in("verification_status", [
      "NEEDS_REVIEW",
      "PENDING",
      "PROCESSING",
      "REJECTED",
      "FAILED",
    ])
    .order("created_at", { ascending: false })
    .limit(50);

  const items: ReviewItem[] = (data || []).map((row) => ({
    id: row.id,
    title: row.title,
    subject: row.subject,
    course: row.course,
    semester: row.semester,
    university: row.university,
    verification_status: row.verification_status,
    created_at: row.created_at,
    uploader: Array.isArray(row.uploader) ? row.uploader[0] : row.uploader,
    ai: Array.isArray(row.ai) ? row.ai[0] : row.ai,
  }));

  return (
    <>
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-violet-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Admin Dashboard
      </Link>

      <h1 className="mt-3 text-2xl font-bold text-slate-900">
        Admin AI Verification Queue
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        Inspect flagged or rejected uploads and override Gemini AI decisions
        when appropriate.
      </p>

      <div className="mt-6">
        <AdminAiReviewClient items={items} />
      </div>
    </>
  );
}

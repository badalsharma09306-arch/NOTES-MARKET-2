import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Download,
  FileText,
  GraduationCap,
  Languages,
  ShieldCheck,
  Star,
  User,
} from "lucide-react";
import { createClient, isServerSupabaseConfigured } from "@/lib/supabase/server";
import { formatDate, formatFileSize, formatINR } from "@/lib/utils";
import type { NoteAiVerification, Review } from "@/types/database";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { VerificationBadge } from "@/components/ui/Badge";
import { NoteDetailActions } from "@/components/notes/NoteDetailActions";

export const dynamic = "force-dynamic";

export default async function NoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isServerSupabaseConfigured()) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: note } = await supabase
    .from("notes")
    .select(
      "*, uploader:profiles!notes_uploader_id_fkey(id, full_name, avatar_url, university, course)"
    )
    .eq("id", id)
    .single();

  if (!note) {
    notFound();
  }

  const [{ data: verification }, { data: reviewsData }] = await Promise.all([
    supabase
      .from("notes_ai_verification")
      .select("*")
      .eq("note_id", id)
      .maybeSingle(),
    supabase
      .from("reviews")
      .select(
        "*, reviewer:profiles!reviews_user_id_fkey(id, full_name, avatar_url, university)"
      )
      .eq("note_id", id)
      .order("created_at", { ascending: false }),
  ]);

  let hasAccess = note.is_free;
  let initialFavorited = false;
  let userReview: { id: string; rating: number; comment: string | null } | null =
    null;

  if (user) {
    if (note.uploader_id === user.id) {
      hasAccess = true;
    } else if (!note.is_free) {
      const { data: purchase } = await supabase
        .from("purchases")
        .select("id")
        .eq("buyer_id", user.id)
        .eq("note_id", id)
        .eq("status", "PAID")
        .maybeSingle();
      if (purchase) hasAccess = true;
    }

    const [{ data: fav }, { data: myRev }] = await Promise.all([
      supabase
        .from("favorites")
        .select("id")
        .eq("note_id", id)
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("reviews")
        .select("id, rating, comment")
        .eq("note_id", id)
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    initialFavorited = Boolean(fav);
    userReview = myRev || null;
  }

  const aiReport = verification as NoteAiVerification | null;
  const reviews = (reviewsData as Review[]) || [];

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar isAuthenticated={Boolean(user)} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-violet-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Marketplace
        </Link>

        <div className="mt-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">
                  <BookOpen className="h-3.5 w-3.5" />
                  {note.subject}
                </span>
                <VerificationBadge status={note.verification_status} />
                {note.unit_number && (
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {note.unit_number}
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                {note.title}
              </h1>
            </div>

            <div className="text-right">
              <span
                className={
                  note.is_free
                    ? "inline-block rounded-full bg-emerald-600 px-4 py-1.5 text-sm font-bold text-white"
                    : "gradient-bg inline-block rounded-full px-4 py-1.5 text-sm font-bold text-white"
                }
              >
                {note.is_free ? "FREE" : formatINR(Number(note.price))}
              </span>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-700">
            {note.description}
          </p>

          {/* Metadata Pills */}
          <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <span className="text-slate-400 font-medium">University</span>
              <p className="mt-0.5 flex items-center gap-1 font-bold text-slate-800">
                <GraduationCap className="h-3.5 w-3.5 text-blue-600" />
                {note.university}
              </p>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Course &amp; Sem</span>
              <p className="mt-0.5 font-bold text-slate-800">
                {note.course} • {note.semester}
              </p>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Language</span>
              <p className="mt-0.5 flex items-center gap-1 font-bold text-slate-800">
                <Languages className="h-3.5 w-3.5 text-violet-600" />
                {note.language}
              </p>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Document</span>
              <p className="mt-0.5 flex items-center gap-1 font-bold text-slate-800">
                <FileText className="h-3.5 w-3.5 text-slate-500" />
                {note.page_count ? `${note.page_count}p` : "PDF"} (
                {formatFileSize(note.file_size)})
              </p>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Rating &amp; DLs</span>
              <p className="mt-0.5 flex items-center gap-2 font-bold text-slate-800">
                <span className="inline-flex items-center gap-0.5 text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {Number(note.average_rating).toFixed(1)} ({note.reviews_count})
                </span>
                <span className="inline-flex items-center gap-0.5 text-slate-600">
                  <Download className="h-3.5 w-3.5" />
                  {note.downloads_count}
                </span>
              </p>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Uploaded</span>
              <p className="mt-0.5 flex items-center gap-1 font-bold text-slate-800">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                {formatDate(note.created_at)}
              </p>
            </div>
          </div>

          {/* Uploader Bar */}
          <div className="mt-5 flex items-center gap-3 border-b border-slate-100 pb-6">
            <div className="gradient-bg flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white">
              <User className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Uploaded by</p>
              <p className="text-sm font-bold text-slate-900">
                {note.uploader?.full_name || "Verified Student"}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6">
            <NoteDetailActions
              noteId={note.id}
              title={note.title}
              isFree={note.is_free}
              price={Number(note.price)}
              hasAccess={hasAccess}
              isOwner={user?.id === note.uploader_id}
              isAuthenticated={Boolean(user)}
              initialFavorited={initialFavorited}
              userReview={userReview}
            />
          </div>
        </div>

        {/* AI Verification Summary Card */}
        {aiReport && (
          <div className="mt-6 rounded-3xl border border-emerald-200/80 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Gemini AI Content Verification Summary
                </h2>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                Relevance Score: {aiReport.relevance_score}/100
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {aiReport.content_summary}
            </p>
            {aiReport.detected_topics.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {aiReport.detected_topics.map((t) => (
                  <span
                    key={t}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Student Reviews */}
        <section className="mt-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold text-slate-900">
            Student Reviews ({reviews.length})
          </h2>

          {reviews.length > 0 ? (
            <div className="mt-4 divide-y divide-slate-100">
              {reviews.map((r) => (
                <div key={r.id} className="py-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-900">
                      {r.reviewer?.full_name || "Student"}
                    </p>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: r.rating }).map((_, idx) => (
                        <Star
                          key={idx}
                          className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                        />
                      ))}
                    </div>
                  </div>
                  {r.comment && (
                    <p className="mt-1.5 text-sm text-slate-600">{r.comment}</p>
                  )}
                  <p className="mt-1 text-[11px] text-slate-400">
                    {formatDate(r.created_at)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">
              No reviews yet. Be the first student to review after accessing
              these notes!
            </p>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}

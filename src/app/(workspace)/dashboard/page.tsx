import Link from "next/link";
import {
  BookOpen,
  Download,
  FileUp,
  IndianRupee,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatINR } from "@/lib/utils";
import type { NoteWithDetails } from "@/types/database";
import { NoteCard } from "@/components/notes/NoteCard";
import { VerificationBadge } from "@/components/ui/Badge";

const NOTE_CARD_COLUMNS =
  "id, uploader_id, title, description, university, course, semester, subject, is_free, price, page_count, verification_status, average_rating, downloads_count, created_at, uploader:profiles!notes_uploader_id_fkey(id, full_name, avatar_url, university, course)";

export default async function DashboardPage() {
  const session = await requireSession();
  const supabase = await createClient();

  const [
    { count: uploadedCount },
    { count: purchasedCount },
    { data: myNotes },
    { data: recentDownloads },
    { data: trendingNotes },
    { data: recommendedNotes },
  ] = await Promise.all([
    supabase
      .from("notes")
      .select("id", { count: "exact", head: true })
      .eq("uploader_id", session.userId),
    supabase
      .from("purchases")
      .select("id", { count: "exact", head: true })
      .eq("buyer_id", session.userId)
      .eq("status", "PAID"),
    supabase
      .from("notes")
      .select("id, title, downloads_count, verification_status, created_at")
      .eq("uploader_id", session.userId)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("downloads")
      .select("id, downloaded_at, note:notes(id, title, subject)")
      .eq("user_id", session.userId)
      .order("downloaded_at", { ascending: false })
      .limit(5),
    supabase
      .from("notes")
      .select(NOTE_CARD_COLUMNS)
      .eq("is_published", true)
      .eq("verification_status", "APPROVED")
      .order("downloads_count", { ascending: false })
      .limit(4),
    (() => {
      let query = supabase
        .from("notes")
        .select(NOTE_CARD_COLUMNS)
        .eq("is_published", true)
        .eq("verification_status", "APPROVED")
        .neq("uploader_id", session.userId);
      if (session.profile?.course) {
        query = query.eq("course", session.profile.course);
      }
      return query.order("average_rating", { ascending: false }).limit(4);
    })(),
  ]);

  const totalDownloadsOnMyNotes =
    myNotes?.reduce((sum, n) => sum + (n.downloads_count || 0), 0) ?? 0;

  const firstName =
    session.profile?.full_name?.split(" ")[0] ||
    session.email.split("@")[0] ||
    "Student";

  const stats = [
    {
      label: "Uploaded Notes",
      value: String(uploadedCount || 0),
      icon: BookOpen,
      color: "bg-violet-50 text-violet-600",
    },
    {
      label: "Purchased Notes",
      value: String(purchasedCount || 0),
      icon: ShoppingBag,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Total Earnings",
      value: formatINR(Number(session.profile?.total_earnings || 0)),
      icon: IndianRupee,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Total Downloads",
      value: String(totalDownloadsOnMyNotes),
      icon: Download,
      color: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <>
      {/* Welcome Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {session.profile?.university
              ? `${session.profile.university} • ${session.profile.course} (${session.profile.semester})`
              : "Complete your academic profile to get personalized note recommendations."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/assistant"
            className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-100"
          >
            <Sparkles className="h-4 w-4" />
            AI Study Assistant
          </Link>
          <Link
            href="/upload"
            className="gradient-bg inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-violet-600/20 transition hover:opacity-95"
          >
            <FileUp className="h-4 w-4" />
            Quick Upload
          </Link>
        </div>
      </div>

      {/* Metrics */}
      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                {item.label}
              </span>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.color}`}
              >
                <item.icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-slate-900">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Recent Activities */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Recent Uploads
            </h2>
            <Link
              href="/my-uploads"
              className="text-xs font-semibold text-violet-700 hover:underline"
            >
              Manage all →
            </Link>
          </div>

          {myNotes && myNotes.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {myNotes.map((n) => (
                <li
                  key={n.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/verification/${n.id}`}
                      className="block truncate text-sm font-semibold text-slate-800 hover:text-violet-700"
                    >
                      {n.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {formatDate(n.created_at)} • {n.downloads_count} downloads
                    </p>
                  </div>
                  <VerificationBadge status={n.verification_status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              You haven&apos;t uploaded any notes yet.{" "}
              <Link href="/upload" className="font-semibold text-violet-700">
                Upload your first PDF
              </Link>
              .
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Recent Study Activity
            </h2>
            <Link
              href="/my-library"
              className="text-xs font-semibold text-violet-700 hover:underline"
            >
              My Library →
            </Link>
          </div>

          {recentDownloads && recentDownloads.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {recentDownloads.map((d) => {
                const noteInfo = Array.isArray(d.note) ? d.note[0] : d.note;
                return (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <Link
                        href={noteInfo ? `/notes/${noteInfo.id}` : "/my-library"}
                        className="block truncate text-sm font-semibold text-slate-800 hover:text-violet-700"
                      >
                        {noteInfo?.title || "Downloaded Note"}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {noteInfo?.subject || "Subject"} • Accessed{" "}
                        {formatDate(d.downloaded_at)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              No recent downloads yet.{" "}
              <Link href="/explore" className="font-semibold text-violet-700">
                Explore verified notes
              </Link>
              .
            </p>
          )}
        </div>
      </div>

      {/* Recommended Notes */}
      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Recommended For You
          </h2>
          <Link
            href="/explore"
            className="text-xs font-semibold text-violet-700 hover:underline"
          >
            Explore more →
          </Link>
        </div>

        {recommendedNotes && recommendedNotes.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(recommendedNotes as unknown as NoteWithDetails[]).map((note) => (
              <NoteCard key={note.id} note={note} />
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            No matching recommendations yet. Browse the{" "}
            <Link href="/explore" className="font-semibold text-violet-700">
              Marketplace
            </Link>
            .
          </div>
        )}
      </section>

      {/* Trending Notes */}
      <section className="mt-8">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-blue-600" />
          <h2 className="text-lg font-bold text-slate-900">Trending Notes</h2>
        </div>

        {trendingNotes && trendingNotes.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(trendingNotes as unknown as NoteWithDetails[]).map((note) => (
              <NoteCard key={note.id} note={note} />
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            Trending notes will appear as students download verified PDFs.
          </div>
        )}
      </section>
    </>
  );
}

import Link from "next/link";
import { Filter, Search, SlidersHorizontal } from "lucide-react";
import { createClient, isServerSupabaseConfigured } from "@/lib/supabase/server";
import { COURSES, POPULAR_SUBJECTS, SEMESTERS } from "@/lib/utils";
import type { NoteWithDetails } from "@/types/database";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { NoteCard } from "@/components/notes/NoteCard";

export const dynamic = "force-dynamic";

interface ExplorePageProps {
  searchParams: Promise<{
    q?: string;
    subject?: string;
    university?: string;
    course?: string;
    semester?: string;
    pricing?: string;
    maxPrice?: string;
    minRating?: string;
    sort?: string;
    page?: string;
  }>;
}

const PAGE_SIZE = 12;

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  let isAuthenticated = false;
  let notes: NoteWithDetails[] = [];
  let totalCount = 0;

  if (isServerSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      isAuthenticated = Boolean(user);

      let query = supabase
        .from("notes")
        .select(
          "id, uploader_id, title, description, university, course, semester, subject, is_free, price, page_count, verification_status, average_rating, downloads_count, created_at, uploader:profiles!notes_uploader_id_fkey(id, full_name, avatar_url, university, course)",
          { count: "exact" }
        )
        .eq("is_published", true)
        .eq("verification_status", "APPROVED");

      if (params.q) {
        const term = params.q.trim();
        query = query.or(
          `title.ilike.%${term}%,description.ilike.%${term}%,subject.ilike.%${term}%,university.ilike.%${term}%`
        );
      }
      if (params.subject) {
        query = query.ilike("subject", `%${params.subject.trim()}%`);
      }
      if (params.university) {
        query = query.ilike("university", `%${params.university.trim()}%`);
      }
      if (params.course) {
        query = query.eq("course", params.course);
      }
      if (params.semester) {
        query = query.eq("semester", params.semester);
      }
      if (params.pricing === "free") {
        query = query.eq("is_free", true);
      } else if (params.pricing === "paid") {
        query = query.eq("is_free", false);
      }
      if (params.maxPrice && Number(params.maxPrice) > 0) {
        query = query.lte("price", Number(params.maxPrice));
      }
      if (params.minRating && Number(params.minRating) > 0) {
        query = query.gte("average_rating", Number(params.minRating));
      }

      if (params.sort === "downloads") {
        query = query.order("downloads_count", { ascending: false });
      } else if (params.sort === "rating") {
        query = query.order("average_rating", { ascending: false });
      } else {
        query = query.order("created_at", { ascending: false });
      }

      const { data, count } = await query.range(offset, offset + PAGE_SIZE - 1);
      notes = (data as unknown as NoteWithDetails[]) || [];
      totalCount = count || 0;
    } catch {
      notes = [];
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar isAuthenticated={isAuthenticated} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              Explore Study Notes
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Browse AI-verified academic PDFs across universities, courses, and
              semesters.
            </p>
          </div>
          <p className="text-xs font-semibold text-slate-500">
            Showing {notes.length} of {totalCount} verified notes
          </p>
        </div>

        {/* Filters Form */}
        <form
          method="GET"
          action="/explore"
          className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                name="q"
                defaultValue={params.q || ""}
                placeholder="Search title, topic, subject, or university..."
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm focus:border-violet-500 focus:outline-none"
              />
            </div>

            <select
              name="subject"
              defaultValue={params.subject || ""}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
            >
              <option value="">All Subjects</option>
              {POPULAR_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <input
              type="text"
              name="university"
              defaultValue={params.university || ""}
              placeholder="University (e.g. DU, VTU)"
              className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
            />

            <select
              name="course"
              defaultValue={params.course || ""}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
            >
              <option value="">All Courses</option>
              {COURSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              name="semester"
              defaultValue={params.semester || ""}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
            >
              <option value="">All Semesters</option>
              {SEMESTERS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              name="pricing"
              defaultValue={params.pricing || ""}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
            >
              <option value="">Free &amp; Paid</option>
              <option value="free">Free Only</option>
              <option value="paid">Paid Only</option>
            </select>

            <select
              name="sort"
              defaultValue={params.sort || "recent"}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
            >
              <option value="recent">Recently Uploaded</option>
              <option value="downloads">Most Downloaded</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Extra Filters:
              </span>
              <input
                type="number"
                name="maxPrice"
                min={0}
                defaultValue={params.maxPrice || ""}
                placeholder="Max Price (₹)"
                className="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-violet-500 focus:outline-none"
              />
              <select
                name="minRating"
                defaultValue={params.minRating || ""}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-violet-500 focus:outline-none"
              >
                <option value="">Any Rating</option>
                <option value="4">4+ Stars</option>
                <option value="3">3+ Stars</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/explore"
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Reset
              </Link>
              <button
                type="submit"
                className="gradient-bg inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold text-white"
              >
                <Filter className="h-3.5 w-3.5" />
                Apply Filters
              </button>
            </div>
          </div>
        </form>

        {/* Results */}
        {notes.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {notes.map((note) => (
              <NoteCard key={note.id} note={note} />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-base font-bold text-slate-800">
              No matching notes found
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing some filters or be the first student to upload notes
              for this subject.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/explore"
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Clear Filters
              </Link>
              <Link
                href="/upload"
                className="gradient-bg rounded-xl px-4 py-2 text-xs font-semibold text-white"
              >
                Upload Notes
              </Link>
            </div>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2">
            {page > 1 && (
              <Link
                href={`/explore?${new URLSearchParams({
                  ...params,
                  page: String(page - 1),
                }).toString()}`}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Previous
              </Link>
            )}
            <span className="px-3 text-xs font-semibold text-slate-600">
              Page {page} of {totalPages}
            </span>
            {page < totalPages && (
              <Link
                href={`/explore?${new URLSearchParams({
                  ...params,
                  page: String(page + 1),
                }).toString()}`}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Next
              </Link>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

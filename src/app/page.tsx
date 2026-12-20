import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Coins,
  FileCheck2,
  Lock,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Upload,
} from "lucide-react";
import { createClient, isServerSupabaseConfigured } from "@/lib/supabase/server";
import { POPULAR_SUBJECTS } from "@/lib/utils";
import type { NoteWithDetails } from "@/types/database";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { HeroSearch } from "@/components/landing/HeroSearch";
import { NoteCard } from "@/components/notes/NoteCard";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  let isAuthenticated = false;
  let trendingNotes: NoteWithDetails[] = [];
  let recentNotes: NoteWithDetails[] = [];

  if (isServerSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data: claimsData } = await supabase.auth.getClaims();
      isAuthenticated = Boolean(claimsData?.claims?.sub);

      const NOTE_CARD_COLS =
        "id, uploader_id, title, description, university, course, semester, subject, is_free, price, page_count, verification_status, average_rating, downloads_count, created_at, uploader:profiles!notes_uploader_id_fkey(id, full_name, avatar_url, university, course)";

      const [{ data: trending }, { data: recent }] = await Promise.all([
        supabase
          .from("notes")
          .select(NOTE_CARD_COLS)
          .eq("is_published", true)
          .eq("verification_status", "APPROVED")
          .order("downloads_count", { ascending: false })
          .limit(4),
        supabase
          .from("notes")
          .select(NOTE_CARD_COLS)
          .eq("is_published", true)
          .eq("verification_status", "APPROVED")
          .order("created_at", { ascending: false })
          .limit(4),
      ]);

      trendingNotes = (trending as unknown as NoteWithDetails[]) || [];
      recentNotes = (recent as unknown as NoteWithDetails[]) || [];
    } catch {
      // Gracefully render landing page if Supabase tables are not migrated yet
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar isAuthenticated={isAuthenticated} />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="hero-mesh relative overflow-hidden border-b border-slate-200/70 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/90 px-4 py-1.5 text-xs font-semibold text-violet-700 shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-violet-600" />
              AI-Verified Academic Notes Marketplace
            </div>

            <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
              Study. Share. <span className="gradient-text">Earn.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Discover university-specific lecture notes, lab manuals, and exam
              guides verified by Gemini AI for genuine academic relevance.
              Upload your own notes and earn from every download.
            </p>

            <HeroSearch />

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/explore"
                className="gradient-bg inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-md shadow-violet-600/20 transition hover:opacity-95"
              >
                Explore Notes
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/upload"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 shadow-xs transition hover:border-violet-200 hover:bg-violet-50/40"
              >
                <Upload className="h-4 w-4 text-violet-600" />
                Upload Notes
              </Link>
            </div>

            <div className="mx-auto mt-10 flex max-w-2xl flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Gemini AI Content Verification
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-4 w-4 text-blue-600" />
                Secure Signed PDF Delivery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Bot className="h-4 w-4 text-violet-600" />
                Built-in AI Study Assistant
              </span>
            </div>
          </div>
        </section>

        {/* Popular Subjects */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Popular Subjects
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Jump straight into high-demand university subjects
              </p>
            </div>
            <Link
              href="/explore"
              className="text-sm font-semibold text-violet-700 hover:underline"
            >
              View all →
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {POPULAR_SUBJECTS.map((subject) => (
              <Link
                key={subject}
                href={`/explore?subject=${encodeURIComponent(subject)}`}
                className="group flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white p-3.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:-translate-y-0.5 hover:border-violet-200 hover:text-violet-700 hover:shadow-md"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600 transition group-hover:bg-violet-600 group-hover:text-white">
                  <BookOpen className="h-4 w-4" />
                </span>
                <span className="truncate">{subject}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Trending Notes */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Trending Notes
                </h2>
                <p className="text-sm text-slate-600">
                  Most downloaded verified notes by students
                </p>
              </div>
            </div>
            <Link
              href="/explore?sort=downloads"
              className="text-sm font-semibold text-violet-700 hover:underline"
            >
              See trending →
            </Link>
          </div>

          {trendingNotes.length > 0 ? (
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {trendingNotes.map((note) => (
                <NoteCard key={note.id} note={note} />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">
                No published notes yet — be the first to upload!
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Upload your semester PDFs, get instant Gemini AI verification, and
                appear here.
              </p>
              <Link
                href="/upload"
                className="gradient-bg mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Notes
              </Link>
            </div>
          )}
        </section>

        {/* Recently Uploaded Notes */}
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Recently Uploaded
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Fresh AI-verified study material added by peers
              </p>
            </div>
            <Link
              href="/explore?sort=recent"
              className="text-sm font-semibold text-violet-700 hover:underline"
            >
              Browse latest →
            </Link>
          </div>

          {recentNotes.length > 0 ? (
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recentNotes.map((note) => (
                <NoteCard key={note.id} note={note} />
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Verified uploads will appear here automatically once students
              publish notes.
            </div>
          )}
        </section>

        {/* How It Works */}
        <section className="border-y border-slate-200/80 bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h2 className="text-3xl font-bold text-slate-900">
                How NotesMarket Works
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Three simple steps to share quality notes and earn reliably
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  step: "01",
                  icon: Upload,
                  title: "Upload Your PDF Notes",
                  desc: "Add your subject, university, course, semester, and set your notes as Free or Paid.",
                },
                {
                  step: "02",
                  icon: FileCheck2,
                  title: "Gemini AI Verification",
                  desc: "Our AI reads the actual PDF content semantically to verify relevance, topic coverage, and quality.",
                },
                {
                  step: "03",
                  icon: Coins,
                  title: "Publish, Study & Earn",
                  desc: "Approved notes go live on the marketplace. Students study with AI tools and you earn on every sale.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="relative rounded-2xl border border-slate-200/80 bg-[#fafbfd] p-6"
                >
                  <span className="text-xs font-extrabold tracking-widest text-violet-600">
                    STEP {item.step}
                  </span>
                  <div className="mt-4 flex h-11 w-11 items-center justify-center rounded-xl gradient-bg text-white shadow-sm">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits of NotesMarket */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-violet-700">
                Why Students Trust NotesMarket
              </span>
              <h2 className="mt-2 text-3xl font-bold text-slate-900">
                No spam, no clickbait PDFs. Only verified academic value.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-600">
                Every upload passes through our semantic Gemini AI verification
                pipeline before reaching students, ensuring titles and
                descriptions match the real document content.
              </p>

              <ul className="mt-6 space-y-3">
                {[
                  "Semantic AI relevance scoring (0–100) & topic detection",
                  "Private Supabase Storage with short-lived signed download URLs",
                  "Built-in Gemini AI Study Assistant for summaries, MCQs & Q&A",
                  "University, course, semester & subject filtering",
                  "Transparent seller earnings & Razorpay-ready Indian checkout",
                ].map((benefit) => (
                  <li
                    key={benefit}
                    className="flex items-start gap-2.5 text-sm font-medium text-slate-700"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl border border-violet-200/70 bg-gradient-to-br from-violet-600 to-blue-600 p-8 text-white shadow-xl shadow-violet-600/15">
              <Sparkles className="h-8 w-8 text-violet-200" />
              <h3 className="mt-4 text-2xl font-bold">
                Ready to turn your semester notes into income?
              </h3>
              <p className="mt-2 text-sm text-violet-100">
                Join students across universities sharing high-quality study
                material and acing exams together.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/signup"
                  className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-violet-700 shadow-sm transition hover:bg-violet-50"
                >
                  Create Free Account
                </Link>
                <Link
                  href="/explore"
                  className="rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  Browse Notes
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

import Link from "next/link";
import { Logo } from "@/components/brand/Logo";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-1">
            <Logo showTagline />
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              The AI-verified academic marketplace built for university students.
              Upload quality PDFs, study smarter with Gemini AI, and earn from
              your hard work.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-900">Marketplace</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/explore" className="hover:text-violet-700">
                  Explore Notes
                </Link>
              </li>
              <li>
                <Link href="/explore?pricing=free" className="hover:text-violet-700">
                  Free Study Notes
                </Link>
              </li>
              <li>
                <Link href="/explore?sort=downloads" className="hover:text-violet-700">
                  Trending Notes
                </Link>
              </li>
              <li>
                <Link href="/upload" className="hover:text-violet-700">
                  Upload &amp; Earn
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-900">Student Tools</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/assistant" className="hover:text-violet-700">
                  AI Study Assistant
                </Link>
              </li>
              <li>
                <Link href="/my-library" className="hover:text-violet-700">
                  My Library
                </Link>
              </li>
              <li>
                <Link href="/my-uploads" className="hover:text-violet-700">
                  My Uploads
                </Link>
              </li>
              <li>
                <Link href="/earnings" className="hover:text-violet-700">
                  Seller Earnings
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-slate-900">Account</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/login" className="hover:text-violet-700">
                  Log in
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-violet-700">
                  Create Account
                </Link>
              </li>
              <li>
                <Link href="/forgot-password" className="hover:text-violet-700">
                  Reset Password
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-violet-700">
                  Student Dashboard
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} NotesMarket. Study. Share. Earn.</p>
          <p className="font-semibold text-slate-700">
            Special Credit: Badal Sharma
          </p>
        </div>
      </div>
    </footer>
  );
}

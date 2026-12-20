import Link from "next/link";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { LogoutButton } from "@/components/dashboard/LogoutButton";

export default async function SettingsPage() {
  const session = await requireSession();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Account Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your security, password, and academic preferences.
        </p>
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Password</h2>
              <p className="text-xs text-slate-500">
                Update your login password securely.
              </p>
            </div>
          </div>
          <Link
            href="/reset-password"
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Change Password
          </Link>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Academic Profile
              </h2>
              <p className="text-xs text-slate-500">
                {session.profile?.university || "Not set"} •{" "}
                {session.profile?.course || ""}
              </p>
            </div>
          </div>
          <Link
            href="/profile"
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Edit Profile
          </Link>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <LogOut className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Sign Out</h2>
              <p className="text-xs text-slate-500">
                Log out of your NotesMarket account on this device.
              </p>
            </div>
          </div>
          <LogoutButton />
        </div>
      </div>
    </div>
  );
}

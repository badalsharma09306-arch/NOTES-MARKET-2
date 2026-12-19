import { redirect } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  Download,
  IndianRupee,
  Receipt,
  ShieldAlert,
  Users,
  XCircle,
} from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/server";
import { formatDate, formatINR } from "@/lib/utils";

export default async function AdminDashboardPage() {
  const session = await requireSession();
  if (!session.isAdmin) {
    redirect("/dashboard");
  }

  const admin = createAdminClient();

  const [
    { count: totalUsers },
    { count: totalNotes },
    { count: totalDownloads },
    { count: totalTransactions },
    { count: pendingReviews },
    { count: rejectedUploads },
    { data: capturedTx },
    { data: recentReports },
    { data: recentUsers },
  ] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin.from("notes").select("id", { count: "exact", head: true }),
    admin.from("downloads").select("id", { count: "exact", head: true }),
    admin.from("transactions").select("id", { count: "exact", head: true }),
    admin
      .from("notes")
      .select("id", { count: "exact", head: true })
      .in("verification_status", ["NEEDS_REVIEW", "PENDING", "PROCESSING"]),
    admin
      .from("notes")
      .select("id", { count: "exact", head: true })
      .eq("verification_status", "REJECTED"),
    admin.from("transactions").select("amount").eq("status", "CAPTURED"),
    admin
      .from("reports")
      .select("id, reason, status, created_at, note:notes(id, title)")
      .order("created_at", { ascending: false })
      .limit(10),
    admin
      .from("profiles")
      .select("id, full_name, email, university, is_banned, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const totalVolume =
    capturedTx?.reduce((sum, t) => sum + Number(t.amount || 0), 0) ?? 0;

  const cards = [
    { label: "Total Users", value: totalUsers || 0, icon: Users },
    { label: "Total Notes", value: totalNotes || 0, icon: BookOpen },
    { label: "Total Downloads", value: totalDownloads || 0, icon: Download },
    {
      label: "Transactions",
      value: totalTransactions || 0,
      icon: Receipt,
    },
    {
      label: "Total Volume",
      value: formatINR(totalVolume),
      icon: IndianRupee,
    },
    {
      label: "Pending AI Reviews",
      value: pendingReviews || 0,
      icon: AlertTriangle,
    },
    { label: "Rejected Uploads", value: rejectedUploads || 0, icon: XCircle },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Platform metrics, AI moderation queue, user management, and reports.
          </p>
        </div>
        <Link
          href="/admin/ai-review"
          className="gradient-bg inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
        >
          <ShieldAlert className="h-4 w-4" />
          Open AI Review Queue ({pendingReviews || 0})
        </Link>
      </div>

      {/* Metrics */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>{c.label}</span>
              <c.icon className="h-4 w-4 text-violet-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900">
              {c.value}
            </p>
          </div>
        ))}
      </div>

      {/* Recent Reports & Users */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">
            Recent Reports &amp; Complaints
          </h2>
          {recentReports && recentReports.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-100 text-xs">
              {recentReports.map((r) => {
                const note = Array.isArray(r.note) ? r.note[0] : r.note;
                return (
                  <li key={r.id} className="py-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">
                        {note?.title || "Reported Note"}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                        {r.status}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600">{r.reason}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatDate(r.created_at)}
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500">
              No reports filed yet.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Recent Users</h2>
          {recentUsers && recentUsers.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-100 text-xs">
              {recentUsers.map((u) => (
                <li
                  key={u.id}
                  className="flex items-center justify-between py-3"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {u.full_name || u.email}
                    </p>
                    <p className="text-slate-500">
                      {u.email} • {u.university || "No university"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 font-bold ${
                      u.is_banned
                        ? "bg-rose-50 text-rose-700"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {u.is_banned ? "Banned" : "Active"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-500">No users yet.</p>
          )}
        </div>
      </div>
    </>
  );
}

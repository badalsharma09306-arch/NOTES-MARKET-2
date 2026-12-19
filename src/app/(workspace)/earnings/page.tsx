import { IndianRupee } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatINR } from "@/lib/utils";

export default async function EarningsPage() {
  const session = await requireSession();
  const supabase = await createClient();

  const { data: transactions } = await supabase
    .from("transactions")
    .select(
      "id, amount, platform_fee, seller_earning, status, created_at, note:notes(id, title, subject)"
    )
    .eq("seller_id", session.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  const totalCaptured =
    transactions
      ?.filter((t) => t.status === "CAPTURED")
      .reduce((acc, t) => acc + Number(t.seller_earning || 0), 0) ?? 0;

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">My Earnings</h1>
      <p className="mt-1 text-sm text-slate-600">
        View revenue earned from your paid study notes (90% seller share).
      </p>

      <div className="mt-6 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <IndianRupee className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Total Net Seller Earnings
            </p>
            <p className="text-3xl font-extrabold text-slate-900">
              {formatINR(
                Math.max(
                  Number(session.profile?.total_earnings || 0),
                  totalCaptured
                )
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        {transactions && transactions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Note</th>
                  <th className="px-5 py-3.5">Gross</th>
                  <th className="px-5 py-3.5">Platform Fee</th>
                  <th className="px-5 py-3.5">Your Earning</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((t) => {
                  const note = Array.isArray(t.note) ? t.note[0] : t.note;
                  return (
                    <tr key={t.id}>
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {note?.title || "Note Sale"}
                      </td>
                      <td className="px-5 py-4">{formatINR(Number(t.amount))}</td>
                      <td className="px-5 py-4 text-slate-500">
                        {formatINR(Number(t.platform_fee))}
                      </td>
                      <td className="px-5 py-4 font-bold text-emerald-700">
                        {formatINR(Number(t.seller_earning))}
                      </td>
                      <td className="px-5 py-4">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                          {t.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500">
                        {formatDate(t.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-10 text-center text-sm text-slate-500">
            No sales transactions yet. Upload high-demand paid notes to start
            earning!
          </div>
        )}
      </div>
    </>
  );
}

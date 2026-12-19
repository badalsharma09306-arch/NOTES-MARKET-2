import Link from "next/link";
import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatINR } from "@/lib/utils";

export default async function PurchasesPage() {
  const session = await requireSession();
  const supabase = await createClient();

  const { data: purchases } = await supabase
    .from("purchases")
    .select("id, amount, status, created_at, note:notes(id, title, subject)")
    .eq("buyer_id", session.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">Purchase History</h1>
      <p className="mt-1 text-sm text-slate-600">
        Track your note orders and payment verification statuses.
      </p>

      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        {purchases && purchases.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Note</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchases.map((p) => {
                  const note = Array.isArray(p.note) ? p.note[0] : p.note;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/50">
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {note ? (
                          <Link
                            href={`/notes/${note.id}`}
                            className="hover:text-violet-700"
                          >
                            {note.title}
                          </Link>
                        ) : (
                          "Note"
                        )}
                      </td>
                      <td className="px-5 py-4 font-bold">
                        {formatINR(Number(p.amount))}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            p.status === "PAID"
                              ? "bg-emerald-50 text-emerald-700"
                              : p.status === "FAILED"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500">
                        {formatDate(p.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-10 text-center text-sm text-slate-500">
            No purchases recorded yet.
          </div>
        )}
      </div>
    </>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils";
import type { Notification } from "@/types/database";

export function NotificationsClient({
  initialItems,
}: {
  initialItems: Notification[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);

  const markAllRead = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {items.some((n) => !n.is_read) && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <CheckCheck className="h-4 w-4 text-violet-600" />
            Mark all as read
          </button>
        </div>
      )}

      {items.length > 0 ? (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex items-start justify-between gap-4 p-5 ${
                n.is_read ? "" : "bg-violet-50/40"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                  <Bell className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{n.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                    {n.message}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {formatDate(n.created_at)}
                  </p>
                </div>
              </div>
              {n.link && (
                <Link
                  href={n.link}
                  className="shrink-0 text-xs font-semibold text-violet-700 hover:underline"
                >
                  Open →
                </Link>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          You have no notifications yet.
        </div>
      )}
    </div>
  );
}

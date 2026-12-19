import { requireSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Notification } from "@/types/database";
import { NotificationsClient } from "@/components/dashboard/NotificationsClient";

export default async function NotificationsPage() {
  const session = await requireSession();
  const supabase = await createClient();

  const { data } = await supabase
    .from("notifications")
    .select("id, user_id, title, message, type, link, is_read, created_at")
    .eq("user_id", session.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
      <p className="mt-1 text-sm text-slate-600">
        AI verification updates, purchase receipts, and admin moderation alerts.
      </p>

      <div className="mt-6">
        <NotificationsClient initialItems={(data as Notification[]) || []} />
      </div>
    </>
  );
}

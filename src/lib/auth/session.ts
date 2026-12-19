import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient, isServerSupabaseConfigured } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export interface SessionContext {
  userId: string;
  email: string;
  profile: Profile | null;
  isAdmin: boolean;
  unreadNotifications: number;
}

export const requireSession = cache(async (): Promise<SessionContext> => {
  if (!isServerSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();

  // Verify JWT claims locally (fast) with fallback to getUser() if claims are absent
  const { data: claimsData } = await supabase.auth.getClaims();
  let userId = claimsData?.claims?.sub as string | undefined;
  let email = (claimsData?.claims?.email as string | undefined) || "";

  if (!userId) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      redirect("/login");
    }
    userId = user.id;
    email = user.email || "";
  }

  const [{ data: profile }, { data: adminRow }, { count: unreadCount }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase
        .from("admin_roles")
        .select("role")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("is_read", false),
    ]);

  return {
    userId,
    email,
    profile: (profile as Profile) || null,
    isAdmin: Boolean(adminRow),
    unreadNotifications: unreadCount || 0,
  };
});

import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";

const moderateSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_ban"),
    targetUserId: z.string().uuid(),
    isBanned: z.boolean(),
  }),
  z.object({
    action: z.literal("delete_note"),
    noteId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("resolve_report"),
    reportId: z.string().uuid(),
    status: z.enum(["RESOLVED", "DISMISSED"]),
  }),
]);

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: adminRole } = await admin
      .from("admin_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!adminRole) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const payload = moderateSchema.parse(await request.json());

    if (payload.action === "toggle_ban") {
      if (payload.targetUserId === user.id) {
        return NextResponse.json(
          { error: "Cannot ban your own admin account." },
          { status: 400 }
        );
      }
      await admin
        .from("profiles")
        .update({ is_banned: payload.isBanned })
        .eq("id", payload.targetUserId);
    } else if (payload.action === "delete_note") {
      const { data: note } = await admin
        .from("notes")
        .select("file_path")
        .eq("id", payload.noteId)
        .single();
      if (note?.file_path) {
        await admin.storage.from("notes-pdfs").remove([note.file_path]);
      }
      await admin.from("notes").delete().eq("id", payload.noteId);
    } else if (payload.action === "resolve_report") {
      await admin
        .from("reports")
        .update({ status: payload.status, resolved_by: user.id })
        .eq("id", payload.reportId);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Admin moderate error:", err);
    return NextResponse.json({ error: "Moderation action failed." }, { status: 500 });
  }
}

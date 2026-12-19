import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";

const overrideSchema = z.object({
  noteId: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED", "NEEDS_REVIEW"]),
  reason: z.string().min(3).max(500),
});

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
      return NextResponse.json({ error: "Forbidden: Admin role required" }, { status: 403 });
    }

    const body = await request.json();
    const { noteId, decision, reason } = overrideSchema.parse(body);

    const { data: note } = await admin
      .from("notes")
      .select("id, title, uploader_id")
      .eq("id", noteId)
      .single();

    if (!note) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    const isApproved = decision === "APPROVED";

    await admin
      .from("notes")
      .update({
        verification_status: decision,
        is_published: isApproved,
      })
      .eq("id", noteId);

    await admin
      .from("notes_ai_verification")
      .update({
        verification_status: decision,
        admin_override_by: user.id,
        admin_override_reason: reason,
        admin_overridden_at: new Date().toISOString(),
      })
      .eq("note_id", noteId);

    await admin.from("notifications").insert({
      user_id: note.uploader_id,
      title: `Admin Review: ${decision}`,
      message: `"${note.title}" was marked ${decision} by an admin. Reason: ${reason}`,
      type: isApproved ? "success" : "warning",
      link: `/verification/${note.id}`,
    });

    return NextResponse.json({ success: true, decision });
  } catch (err) {
    console.error("Admin override error:", err);
    return NextResponse.json(
      { error: "Failed to apply admin override." },
      { status: 500 }
    );
  }
}

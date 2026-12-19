import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: noteId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const downloadMode = Boolean(body?.download);

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Please log in to access PDFs." }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: note, error: noteErr } = await admin
      .from("notes")
      .select("*")
      .eq("id", noteId)
      .single();

    if (noteErr || !note) {
      return NextResponse.json({ error: "Note not found." }, { status: 404 });
    }

    const isOwner = note.uploader_id === user.id;
    const { data: adminRole } = await admin
      .from("admin_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();
    const isAdmin = Boolean(adminRole);

    if (!note.is_published && !isOwner && !isAdmin) {
      return NextResponse.json(
        { error: "This note is not published yet." },
        { status: 403 }
      );
    }

    // Paid note authorization check
    if (!note.is_free && !isOwner && !isAdmin) {
      const { data: purchase } = await admin
        .from("purchases")
        .select("id")
        .eq("buyer_id", user.id)
        .eq("note_id", noteId)
        .eq("status", "PAID")
        .maybeSingle();

      if (!purchase) {
        return NextResponse.json(
          { error: "Purchase required to access this paid PDF." },
          { status: 403 }
        );
      }
    }

    // Generate short-lived signed URL (120 seconds)
    const { data: signed, error: signErr } = await admin.storage
      .from("notes-pdfs")
      .createSignedUrl(note.file_path, 120, {
        download: downloadMode ? note.file_name : false,
      });

    if (signErr || !signed?.signedUrl) {
      return NextResponse.json(
        { error: "Could not generate secure PDF access URL." },
        { status: 500 }
      );
    }

    // Record access in downloads & increment downloads_count (non-blocking)
    if (!isOwner) {
      await admin.from("downloads").insert({
        note_id: note.id,
        user_id: user.id,
      });

      await admin
        .from("notes")
        .update({ downloads_count: (note.downloads_count || 0) + 1 })
        .eq("id", note.id);
    }

    return NextResponse.json({
      signedUrl: signed.signedUrl,
      fileName: note.file_name,
    });
  } catch (err) {
    console.error("PDF access error:", err);
    return NextResponse.json(
      { error: "Unexpected error generating PDF link." },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { extractPdfContent } from "@/lib/pdf/extract";
import {
  isGeminiConfigured,
  runStudyAssistantWithGemini,
} from "@/lib/ai/gemini";

export const maxDuration = 60;

const requestSchema = z.object({
  noteId: z.string().uuid(),
  mode: z.enum([
    "qa",
    "summarize",
    "explain_simple",
    "important_questions",
    "mcqs",
    "revision_notes",
  ]),
  question: z.string().max(1000).optional(),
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

    if (!isGeminiConfigured()) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured on the server." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { noteId, mode, question } = requestSchema.parse(body);

    const db = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createAdminClient()
      : supabase;

    const { data: note } = await db
      .from("notes")
      .select("*")
      .eq("id", noteId)
      .single();

    if (!note) {
      return NextResponse.json({ error: "Note not found." }, { status: 404 });
    }

    // Check file access permissions
    const isOwner = note.uploader_id === user.id;
    const { data: adminRole } = await db
      .from("admin_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    let hasAccess = isOwner || Boolean(adminRole) || (note.is_published && note.is_free);

    if (!hasAccess && note.is_published && !note.is_free) {
      const { data: purchase } = await db
        .from("purchases")
        .select("id")
        .eq("buyer_id", user.id)
        .eq("note_id", noteId)
        .eq("status", "PAID")
        .maybeSingle();
      if (purchase) hasAccess = true;
    }

    if (!hasAccess) {
      return NextResponse.json(
        { error: "You do not have access to use this paid PDF with the AI Assistant." },
        { status: 403 }
      );
    }

    const { data: fileBlob, error: dlErr } = await db.storage
      .from("notes-pdfs")
      .download(note.file_path);

    if (dlErr || !fileBlob) {
      return NextResponse.json(
        { error: "Could not read PDF file from storage." },
        { status: 500 }
      );
    }

    const arrayBuffer = await fileBlob.arrayBuffer();
    const pdfBytes = new Uint8Array(arrayBuffer);
    const extraction = await extractPdfContent(pdfBytes);
    if (!extraction.isReadable || extraction.pdfType === "CORRUPTED") {
      return NextResponse.json(
        { error: extraction.error || "PDF is corrupted or unreadable." },
        { status: 422 }
      );
    }

    const answer = await runStudyAssistantWithGemini({
      noteTitle: note.title,
      subject: note.subject,
      extractedText: extraction.text,
      pdfBuffer: pdfBytes,
      mode,
      question,
    });

    return NextResponse.json({ answer });
  } catch (err) {
    console.error("AI Study Assistant error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "AI Study Assistant failed to respond.",
      },
      { status: 500 }
    );
  }
}

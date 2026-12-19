import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { extractPdfContent } from "@/lib/pdf/extract";
import { isGeminiConfigured, verifyNoteWithGemini } from "@/lib/ai/gemini";

export const maxDuration = 60;

async function authorizeNoteAccess(noteId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      error: NextResponse.json(
        {
          error:
            "SUPABASE_SERVICE_ROLE_KEY is missing in .env.local. Add your service_role/secret key and restart the dev server.",
        },
        { status: 503 }
      ),
    };
  }

  const admin = createAdminClient();
  const { data: note, error: noteError } = await admin
    .from("notes")
    .select("*")
    .eq("id", noteId)
    .single();

  if (noteError || !note) {
    return { error: NextResponse.json({ error: "Note not found" }, { status: 404 }) };
  }

  const { data: adminRole } = await admin
    .from("admin_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (note.uploader_id !== user.id && !adminRole) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }

  return { admin, note, user };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: noteId } = await context.params;
  const auth = await authorizeNoteAccess(noteId);
  if ("error" in auth) return auth.error;

  const { admin, note } = auth;
  const { data: report } = await admin
    .from("notes_ai_verification")
    .select("*")
    .eq("note_id", noteId)
    .maybeSingle();

  return NextResponse.json({
    note: {
      id: note.id,
      title: note.title,
      verification_status: note.verification_status,
      is_published: note.is_published,
      page_count: note.page_count,
    },
    report: report || null,
  });
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: noteId } = await context.params;
  const auth = await authorizeNoteAccess(noteId);
  if ("error" in auth) return auth.error;

  const { admin, note } = auth;

  try {
    if (!isGeminiConfigured()) {
      throw new Error(
        "GEMINI_API_KEY is not configured on the server. Add it to .env.local and restart."
      );
    }

    // Mark note as PROCESSING (fallback gracefully if migration 0002 not yet applied)
    const { error: procErr } = await admin
      .from("notes")
      .update({ verification_status: "PROCESSING", is_published: false })
      .eq("id", note.id);

    if (procErr) {
      console.warn("[Verify] Could not set PROCESSING status (run migration 0002):", procErr.message);
    }

    console.info(`[Verify] Starting verification for note ${note.id} (${note.file_name})`);

    // 1. Download PDF from private Supabase Storage bucket
    const { data: fileBlob, error: downloadError } = await admin.storage
      .from("notes-pdfs")
      .download(note.file_path);

    if (downloadError || !fileBlob) {
      throw new Error(
        `Failed to download PDF from storage: ${downloadError?.message || "File missing"}`
      );
    }

    const arrayBuffer = await fileBlob.arrayBuffer();
    const pdfBytes = new Uint8Array(arrayBuffer);

    // 2. Detect PDF type (TEXT, SCANNED, MIXED, CORRUPTED) & extract text
    const extraction = await extractPdfContent(pdfBytes);
    const needsVision =
      extraction.pdfType === "SCANNED" || extraction.pdfType === "MIXED";

    console.info(
      `[Verify] Note ${note.id}: type=${extraction.pdfType}, pages=${extraction.pageCount}, textPages=${extraction.textPagesCount}, scannedPages=${extraction.scannedPagesCount}`
    );

    // Save intermediate progress so UI polling shows PDF type & OCR status
    await admin
      .from("notes_ai_verification")
      .upsert(
        {
          note_id: note.id,
          relevance_score: 0,
          title_match: false,
          description_match: false,
          subject_match: false,
          semester_match: false,
          detected_topics: [],
          irrelevant_topics: [],
          content_summary: needsVision
            ? "Running Gemini Vision OCR on scanned/image pages..."
            : "Analyzing extracted PDF text...",
          quality_issues: [],
          verification_status: "NEEDS_REVIEW",
          reason: "Verification in progress...",
          pdf_type: extraction.pdfType,
          ocr_status: needsVision ? "PROCESSING" : "NOT_REQUIRED",
          pages_total: extraction.pageCount,
          pages_processed: extraction.textPagesCount,
          processing_stage: needsVision ? "OCR_AND_AI_ANALYSIS" : "AI_ANALYSIS",
          processing_error: null,
        },
        { onConflict: "note_id" }
      )
      .then(({ error }) => {
        if (error) {
          console.warn("[Verify] Intermediate progress upsert skipped:", error.message);
        }
      });

    // 3. Run Gemini semantic + Vision verification
    const { report, modelUsed, usedVisionOcr } = await verifyNoteWithGemini({
      title: note.title,
      description: note.description,
      university: note.university,
      course: note.course,
      department: note.department,
      semester: note.semester,
      subject: note.subject,
      unitNumber: note.unit_number,
      language: note.language,
      extractedText: extraction.text,
      pageCount: extraction.pageCount,
      pdfType: extraction.pdfType,
      textPagesCount: extraction.textPagesCount,
      scannedPagesCount: extraction.scannedPagesCount,
      isReadable: extraction.isReadable,
      extractionError: extraction.error,
      pdfBuffer: needsVision ? pdfBytes : undefined,
    });

    const isApproved = report.verification_status === "APPROVED";

    // 4. Upsert final AI verification report
    const fullPayload = {
      note_id: note.id,
      relevance_score: report.relevance_score,
      title_match: report.title_match,
      description_match: report.description_match,
      subject_match: report.subject_match,
      semester_match: report.semester_match,
      detected_topics: report.detected_topics,
      irrelevant_topics: report.irrelevant_topics,
      content_summary: report.content_summary,
      quality_issues: report.quality_issues,
      verification_status: report.verification_status,
      reason: report.reason,
      extracted_text_preview: extraction.text
        ? extraction.text.slice(0, 1500)
        : report.content_summary.slice(0, 1500),
      model_used: modelUsed,
      pdf_type: extraction.pdfType,
      ocr_status: usedVisionOcr ? "COMPLETED" : "NOT_REQUIRED",
      pages_total: extraction.pageCount,
      pages_processed: extraction.pageCount,
      processing_stage: "COMPLETED",
      processing_error: null,
      verified_at: new Date().toISOString(),
    };

    let { error: upsertError } = await admin
      .from("notes_ai_verification")
      .upsert(fullPayload, { onConflict: "note_id" });

    // Fallback if migration 0002 columns haven't been added yet
    if (upsertError && upsertError.message.includes("column")) {
      const legacyPayload = {
        note_id: note.id,
        relevance_score: report.relevance_score,
        title_match: report.title_match,
        description_match: report.description_match,
        subject_match: report.subject_match,
        semester_match: report.semester_match,
        detected_topics: report.detected_topics,
        irrelevant_topics: report.irrelevant_topics,
        content_summary: report.content_summary,
        quality_issues: report.quality_issues,
        verification_status: report.verification_status,
        reason: report.reason,
        extracted_text_preview: fullPayload.extracted_text_preview,
        model_used: modelUsed,
      };
      const retryRes = await admin
        .from("notes_ai_verification")
        .upsert(legacyPayload, { onConflict: "note_id" });
      upsertError = retryRes.error;
    }

    if (upsertError) {
      throw new Error(`Failed to store verification report: ${upsertError.message}`);
    }

    // 5. Update note status & publishing state
    await admin
      .from("notes")
      .update({
        verification_status: report.verification_status,
        is_published: isApproved,
        page_count: extraction.pageCount || note.page_count,
      })
      .eq("id", note.id);

    // 6. Notify uploader
    await admin.from("notifications").insert({
      user_id: note.uploader_id,
      title: isApproved
        ? "Notes Approved & Published!"
        : report.verification_status === "NEEDS_REVIEW"
          ? "Notes Flagged for Admin Review"
          : "Notes Verification Rejected",
      message: `${note.title}: ${report.reason}`,
      type: isApproved
        ? "success"
        : report.verification_status === "NEEDS_REVIEW"
          ? "warning"
          : "error",
      link: `/verification/${note.id}`,
    });

    console.info(
      `[Verify] Completed note ${note.id}: status=${report.verification_status}, score=${report.relevance_score}`
    );

    return NextResponse.json({
      noteId: note.id,
      verification_status: report.verification_status,
      is_published: isApproved,
      pdf_type: extraction.pdfType,
      pages_total: extraction.pageCount,
      report,
    });
  } catch (err) {
    const errMsg =
      err instanceof Error ? err.message : "AI verification failed unexpectedly.";
    console.error(`[Verify Error] Note ${noteId}:`, err);

    // Ensure note is NEVER left stuck in PROCESSING or PENDING
    const { error: failUpdateErr } = await admin
      .from("notes")
      .update({ verification_status: "FAILED", is_published: false })
      .eq("id", note.id);

    if (failUpdateErr) {
      // Fallback to NEEDS_REVIEW if migration 0002 hasn't been applied
      await admin
        .from("notes")
        .update({ verification_status: "NEEDS_REVIEW", is_published: false })
        .eq("id", note.id);
    }

    await admin
      .from("notes_ai_verification")
      .upsert(
        {
          note_id: note.id,
          relevance_score: 0,
          title_match: false,
          description_match: false,
          subject_match: false,
          semester_match: false,
          detected_topics: [],
          irrelevant_topics: [],
          content_summary: "Verification failed before completion.",
          quality_issues: [errMsg],
          verification_status: "FAILED",
          reason: errMsg,
          processing_stage: "FAILED",
          ocr_status: "FAILED",
          processing_error: errMsg,
        },
        { onConflict: "note_id" }
      )
      .then(() => {});

    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}

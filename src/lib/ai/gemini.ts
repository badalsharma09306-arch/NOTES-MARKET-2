import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import type { PdfType, VerificationReportJSON } from "@/types/database";
import { buildRepresentativeExcerpt } from "@/lib/pdf/extract";

const verificationSchema = z.object({
  relevance_score: z.number().int().min(0).max(100),
  title_match: z.boolean(),
  description_match: z.boolean(),
  subject_match: z.boolean(),
  semester_match: z.boolean(),
  detected_topics: z.array(z.string()),
  irrelevant_topics: z.array(z.string()),
  content_summary: z.string(),
  quality_issues: z.array(z.string()),
  verification_status: z.enum(["APPROVED", "NEEDS_REVIEW", "REJECTED"]),
  reason: z.string(),
});

export function isGeminiConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY &&
      process.env.GEMINI_API_KEY !== "your-gemini-api-key"
  );
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({ apiKey });
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("429") ||
    msg.includes("503") ||
    msg.includes("500") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("ETIMEDOUT") ||
    msg.includes("ECONNRESET") ||
    msg.includes("fetch failed")
  );
}

async function withTimeoutAndRetry<T>(
  fn: () => Promise<T>,
  { timeoutMs = 45000, maxRetries = 2 } = {}
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await Promise.race([
        fn(),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error(`Gemini request timed out after ${timeoutMs / 1000}s`)),
            timeoutMs
          )
        ),
      ]);
      return result;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isTransientError(err)) {
        const delayMs = 1500 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

export interface VerifyNoteInput {
  title: string;
  description: string;
  university: string;
  course: string;
  department: string;
  semester: string;
  subject: string;
  unitNumber?: string | null;
  language: string;
  extractedText: string;
  pageCount: number;
  pdfType: PdfType;
  textPagesCount: number;
  scannedPagesCount: number;
  isReadable: boolean;
  extractionError?: string;
  pdfBuffer?: Uint8Array;
}

export interface VerifyNoteOutput {
  report: VerificationReportJSON;
  modelUsed: string;
  usedVisionOcr: boolean;
}

const INLINE_PDF_MAX_BYTES = 15 * 1024 * 1024; // 15 MB

export async function verifyNoteWithGemini(
  input: VerifyNoteInput
): Promise<VerifyNoteOutput> {
  // Corrupted or non-PDF files must immediately be rejected
  if (!input.isReadable || input.pdfType === "CORRUPTED") {
    return {
      modelUsed: "system-pdf-validator",
      usedVisionOcr: false,
      report: {
        relevance_score: 0,
        title_match: false,
        description_match: false,
        subject_match: false,
        semester_match: false,
        detected_topics: [],
        irrelevant_topics: [],
        content_summary:
          "The uploaded file is corrupted, malformed, or not a valid PDF.",
        quality_issues: [
          input.extractionError || "Invalid or corrupted PDF structure.",
        ],
        verification_status: "REJECTED",
        reason:
          input.extractionError ||
          "The uploaded file could not be parsed as a valid PDF. Please upload a valid PDF document.",
      },
    };
  }

  const modelName = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const ai = getGeminiClient();
  const needsVision =
    input.pdfType === "SCANNED" || input.pdfType === "MIXED";

  const excerpt = input.extractedText
    ? buildRepresentativeExcerpt(input.extractedText, 24000)
    : "";

  const visionInstructions = needsVision
    ? `
PDF TYPE: ${input.pdfType} (${input.pageCount} total pages: ${input.textPagesCount} text-based, ${input.scannedPagesCount} scanned/image-based).
VISION / OCR INSTRUCTIONS:
- Visually inspect the attached PDF pages using Gemini Vision.
- Read printed text, handwritten notes, headings, diagrams, tables, and equations.
- Support both English and Hindi content.
- ${input.pdfType === "MIXED" ? "Combine the extracted text below with the visual content from scanned/image pages without duplicating information." : "Extract the educational content directly from the scanned/camera-captured page images."}
- If pages are completely blank, too blurry to read, or non-educational, report that in quality_issues and do NOT approve.`
    : `PDF TYPE: TEXT (${input.pageCount} pages).`;

  const prompt = `You are the Academic Quality & Relevance Verification Engine for NotesMarket, a student notes marketplace.

Your job is to semantically analyze the actual content of the uploaded PDF and compare it against the uploader's metadata.

IMPORTANT RULES:
1. Do NOT approve a document just because its title matches the description. Actually inspect the PDF content.
2. Judge relevance using SEMANTIC UNDERSTANDING of the educational content, NOT mere keyword matching.
3. Do NOT invent topics or claim to have verified content you cannot see or read.
4. Detect misleading, unrelated, spam, or mismatched uploads (e.g., Physics notes uploaded under DBMS, or random non-academic documents).
5. Determine verification_status:
   - "APPROVED": High semantic relevance (relevance_score >= 75), matches subject and title, genuine academic notes with readable content.
   - "NEEDS_REVIEW": Medium relevance (relevance_score 45-74), partial match, slightly blurry handwriting/scans, ambiguous semester/course fit, or minor quality concerns for admin review.
   - "REJECTED": Low relevance (relevance_score < 45), wrong subject/topic, blank/unreadable pages, or non-educational content.

${visionInstructions}

UPLOADED METADATA:
- Title: ${input.title}
- Description: ${input.description}
- University: ${input.university}
- Course: ${input.course}
- Department: ${input.department}
- Semester: ${input.semester}
- Subject: ${input.subject}
- Unit Number: ${input.unitNumber || "Not specified"}
- Language: ${input.language}
- Page Count: ${input.pageCount}

${excerpt ? `EXTRACTED TEXT EXCERPT:\n"""\n${excerpt}\n"""` : ""}`;

  let uploadedGeminiFileName: string | null = null;

  try {
    let contents: unknown = prompt;

    if (needsVision && input.pdfBuffer && input.pdfBuffer.byteLength > 0) {
      if (input.pdfBuffer.byteLength <= INLINE_PDF_MAX_BYTES) {
        const base64Data = Buffer.from(input.pdfBuffer).toString("base64");
        if (!base64Data) {
          throw new Error("PDF buffer was empty when encoding for Gemini Vision.");
        }
        contents = [
          {
            inlineData: {
              mimeType: "application/pdf",
              data: base64Data,
            },
          },
          prompt,
        ];
      } else {
        // Upload large PDFs (>15 MB, up to 200 MB) via Gemini Files API
        const copy = new Uint8Array(input.pdfBuffer.byteLength);
        copy.set(input.pdfBuffer);
        const blob = new Blob([copy.buffer], { type: "application/pdf" });
        const uploaded = await withTimeoutAndRetry(
          () =>
            ai.files.upload({
              file: blob,
              config: { mimeType: "application/pdf" },
            }),
          { timeoutMs: 60000, maxRetries: 1 }
        );
        uploadedGeminiFileName = uploaded.name || null;
        contents = [
          {
            fileData: {
              fileUri: uploaded.uri,
              mimeType: uploaded.mimeType || "application/pdf",
            },
          },
          prompt,
        ];
      }
    }

    const response = await withTimeoutAndRetry(
      () =>
        ai.models.generateContent({
          model: modelName,
          contents: contents as Parameters<typeof ai.models.generateContent>[0]["contents"],
          config: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                relevance_score: { type: Type.INTEGER },
                title_match: { type: Type.BOOLEAN },
                description_match: { type: Type.BOOLEAN },
                subject_match: { type: Type.BOOLEAN },
                semester_match: { type: Type.BOOLEAN },
                detected_topics: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                irrelevant_topics: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                content_summary: { type: Type.STRING },
                quality_issues: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                verification_status: {
                  type: Type.STRING,
                  enum: ["APPROVED", "NEEDS_REVIEW", "REJECTED"],
                },
                reason: { type: Type.STRING },
              },
              required: [
                "relevance_score",
                "title_match",
                "description_match",
                "subject_match",
                "semester_match",
                "detected_topics",
                "irrelevant_topics",
                "content_summary",
                "quality_issues",
                "verification_status",
                "reason",
              ],
            },
          },
        }),
      { timeoutMs: 45000, maxRetries: 2 }
    );

    const rawText = response.text;
    if (!rawText) {
      throw new Error("Gemini returned an empty response during verification.");
    }

    const parsed = verificationSchema.parse(JSON.parse(rawText));

    let finalStatus = parsed.verification_status;
    if (parsed.relevance_score < 45) {
      finalStatus = "REJECTED";
    } else if (parsed.relevance_score < 75 && finalStatus === "APPROVED") {
      finalStatus = "NEEDS_REVIEW";
    }

    return {
      modelUsed: modelName,
      usedVisionOcr: needsVision,
      report: {
        ...parsed,
        verification_status: finalStatus,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // If Gemini rejects the PDF itself as malformed/corrupted
    if (msg.includes("INVALID_ARGUMENT") && msg.toLowerCase().includes("corrupt")) {
      return {
        modelUsed: modelName,
        usedVisionOcr: needsVision,
        report: {
          relevance_score: 0,
          title_match: false,
          description_match: false,
          subject_match: false,
          semester_match: false,
          detected_topics: [],
          irrelevant_topics: [],
          content_summary: "PDF could not be processed because it appears corrupted or empty.",
          quality_issues: ["Malformed or unreadable PDF data."],
          verification_status: "REJECTED",
          reason: "The uploaded PDF appears corrupted or unreadable.",
        },
      };
    }
    throw err;
  } finally {
    if (uploadedGeminiFileName) {
      await ai.files.delete({ name: uploadedGeminiFileName }).catch(() => {});
    }
  }
}

export type StudyMode =
  | "qa"
  | "summarize"
  | "explain_simple"
  | "important_questions"
  | "mcqs"
  | "revision_notes";

export async function runStudyAssistantWithGemini(params: {
  noteTitle: string;
  subject: string;
  extractedText: string;
  pdfBuffer?: Uint8Array;
  mode: StudyMode;
  question?: string;
}): Promise<string> {
  const modelName = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const ai = getGeminiClient();
  const excerpt = params.extractedText
    ? buildRepresentativeExcerpt(params.extractedText, 30000)
    : "";

  const modeInstructions: Record<StudyMode, string> = {
    summarize:
      "Provide a clear, well-structured academic summary of these notes with key takeaways and bullet points.",
    explain_simple:
      "Explain the core and difficult concepts in these notes in simple, beginner-friendly language with clear examples.",
    important_questions:
      "Generate 8-10 important exam-oriented questions (short and long answer) based strictly on these notes, with brief answer hints.",
    mcqs:
      "Generate 8 multiple-choice questions (MCQs) with 4 options (A-D), the correct answer, and a 1-line explanation for each, grounded strictly in these notes.",
    revision_notes:
      "Create concise, high-yield last-minute revision notes (definitions, formulas/key rules, comparisons, and memory hooks) from this PDF.",
    qa: `Answer the student's question accurately based on the provided PDF notes. If the answer is not covered in the notes, state that clearly.\n\nStudent Question: ${params.question || "Explain the main topics covered."}`,
  };

  const prompt = `You are the NotesMarket AI Study Assistant helping a university student study effectively.
Note Title: ${params.noteTitle}
Subject: ${params.subject}

Task: ${modeInstructions[params.mode]}

Use clean Markdown formatting (headings, bullet points, bold terms). Stay grounded in the PDF content.
${excerpt ? `\nPDF TEXT CONTENT:\n"""\n${excerpt}\n"""` : ""}`;

  let contents: unknown = prompt;
  if (!excerpt && params.pdfBuffer && params.pdfBuffer.byteLength <= INLINE_PDF_MAX_BYTES) {
    contents = [
      {
        inlineData: {
          mimeType: "application/pdf",
          data: Buffer.from(params.pdfBuffer).toString("base64"),
        },
      },
      prompt,
    ];
  }

  const response = await withTimeoutAndRetry(
    () =>
      ai.models.generateContent({
        model: modelName,
        contents: contents as Parameters<typeof ai.models.generateContent>[0]["contents"],
        config: { temperature: 0.3 },
      }),
    { timeoutMs: 45000, maxRetries: 1 }
  );

  return response.text || "I could not generate a response for this note.";
}

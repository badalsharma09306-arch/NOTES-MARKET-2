import { extractText, getDocumentProxy } from "unpdf";
import type { PdfType } from "@/types/database";

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
  pdfType: PdfType;
  textPagesCount: number;
  scannedPagesCount: number;
  isReadable: boolean;
  error?: string;
}

const MIN_PAGE_TEXT_CHARS = 40;

/**
 * Inspects a PDF buffer page-by-page to classify it as TEXT, SCANNED, MIXED, or CORRUPTED.
 * Never assumes empty text extraction means an empty PDF — scanned/camera PDFs are
 * classified as SCANNED so Gemini Vision can read them.
 */
export async function extractPdfContent(
  buffer: ArrayBuffer | Uint8Array
): Promise<PdfExtractionResult> {
  try {
    // Copy the buffer so pdfjs/unpdf never detaches the caller's ArrayBuffer
    const data =
      buffer instanceof Uint8Array
        ? buffer.slice()
        : new Uint8Array(buffer.slice(0));

    if (data.byteLength < 100) {
      return {
        text: "",
        pageCount: 0,
        pdfType: "CORRUPTED",
        textPagesCount: 0,
        scannedPagesCount: 0,
        isReadable: false,
        error: "File is too small to be a valid PDF document.",
      };
    }

    // Verify PDF magic header (%PDF-)
    const header = new TextDecoder("ascii").decode(data.slice(0, 8));
    if (!header.startsWith("%PDF-")) {
      return {
        text: "",
        pageCount: 0,
        pdfType: "CORRUPTED",
        textPagesCount: 0,
        scannedPagesCount: 0,
        isReadable: false,
        error: "Invalid PDF file header. The file may be corrupted or not a real PDF.",
      };
    }

    const pdf = await getDocumentProxy(data);
    const { totalPages, text: perPageTexts } = await extractText(pdf, {
      mergePages: false,
    });

    const pages = Array.isArray(perPageTexts) ? perPageTexts : [String(perPageTexts || "")];
    const pageCount = totalPages || pages.length || 1;

    let textPagesCount = 0;
    let scannedPagesCount = 0;
    const cleanedPages: string[] = [];

    for (let i = 0; i < pages.length; i++) {
      const cleaned = (pages[i] || "").replace(/\s+/g, " ").trim();
      if (cleaned.length >= MIN_PAGE_TEXT_CHARS) {
        textPagesCount++;
        cleanedPages.push(`[Page ${i + 1}] ${cleaned}`);
      } else {
        scannedPagesCount++;
      }
    }

    // Account for any remaining pages if extractText returned fewer items
    if (pages.length < pageCount) {
      scannedPagesCount += pageCount - pages.length;
    }

    const mergedText = cleanedPages.join("\n\n");

    let pdfType: PdfType = "TEXT";
    if (textPagesCount === 0) {
      pdfType = "SCANNED";
    } else if (scannedPagesCount > 0) {
      pdfType = "MIXED";
    }

    return {
      text: mergedText,
      pageCount,
      pdfType,
      textPagesCount,
      scannedPagesCount,
      isReadable: true,
    };
  } catch (err) {
    return {
      text: "",
      pageCount: 0,
      pdfType: "CORRUPTED",
      textPagesCount: 0,
      scannedPagesCount: 0,
      isReadable: false,
      error:
        err instanceof Error
          ? `Failed to parse PDF: ${err.message}`
          : "Failed to parse PDF due to an unknown error.",
    };
  }
}

/**
 * Samples up to maxChars from beginning, middle, and end of extracted text
 * so Gemini sees the full structure of long documents without exceeding token limits.
 */
export function buildRepresentativeExcerpt(text: string, maxChars = 28000): string {
  if (text.length <= maxChars) return text;
  const partSize = Math.floor(maxChars / 3);
  const start = text.slice(0, partSize);
  const midStart = Math.floor(text.length / 2 - partSize / 2);
  const middle = text.slice(midStart, midStart + partSize);
  const end = text.slice(text.length - partSize);
  return `${start}\n\n[... middle section ...]\n\n${middle}\n\n[... final section ...]\n\n${end}`;
}

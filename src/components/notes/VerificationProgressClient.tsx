"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileScan,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { NoteAiVerification, VerificationStatus } from "@/types/database";
import { VerificationBadge } from "@/components/ui/Badge";

interface VerificationProgressClientProps {
  noteId: string;
  noteTitle: string;
  initialStatus: VerificationStatus;
  initialPublished: boolean;
  initialPageCount: number | null;
  initialReport: NoteAiVerification | null;
  autoStart?: boolean;
}

export function VerificationProgressClient({
  noteId,
  noteTitle,
  initialStatus,
  initialPublished,
  initialPageCount,
  initialReport,
  autoStart = false,
}: VerificationProgressClientProps) {
  const router = useRouter();
  const [status, setStatus] = useState<VerificationStatus>(initialStatus);
  const [isPublished, setIsPublished] = useState(initialPublished);
  const [pageCount, setPageCount] = useState<number | null>(initialPageCount);
  const [report, setReport] = useState<NoteAiVerification | null>(initialReport);
  const [isTriggering, setIsTriggering] = useState(false);
  const [triggerError, setTriggerError] = useState<string | null>(null);
  const startedRef = useRef(false);

  const pollStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/notes/${noteId}/verify`, {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.note) {
        setStatus(data.note.verification_status);
        setIsPublished(data.note.is_published);
        setPageCount(data.note.page_count);
      }
      if (data.report) {
        setReport(data.report);
      }
    } catch {
      // Ignore transient poll errors
    }
  }, [noteId]);

  const runVerification = useCallback(async () => {
    setTriggerError(null);
    setIsTriggering(true);
    setStatus("PROCESSING");

    // Start polling intermediate stages (PDF type, OCR status, pages) while POST runs
    const pollInterval = setInterval(() => {
      pollStatus();
    }, 2000);

    try {
      const res = await fetch(`/api/notes/${noteId}/verify`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTriggerError(data.error || `Verification failed (${res.status}).`);
        setStatus("FAILED");
      } else {
        setStatus(data.verification_status);
        setIsPublished(Boolean(data.is_published));
      }
      await pollStatus();
      router.refresh();
    } catch (err) {
      setTriggerError(
        err instanceof Error ? err.message : "Network error during verification."
      );
      setStatus("FAILED");
    } finally {
      clearInterval(pollInterval);
      setIsTriggering(false);
    }
  }, [noteId, pollStatus, router]);

  // Auto-start if redirected from UploadForm (?autostart=1) and still PENDING
  useEffect(() => {
    if (
      autoStart &&
      !startedRef.current &&
      (initialStatus === "PENDING" || initialStatus === "PROCESSING")
    ) {
      startedRef.current = true;
      runVerification();
    }
  }, [autoStart, initialStatus, runVerification]);

  // Poll if page loaded while another tab/request is PROCESSING
  useEffect(() => {
    if (status !== "PROCESSING" || isTriggering) return;
    const id = setInterval(pollStatus, 2500);
    return () => clearInterval(id);
  }, [status, isTriggering, pollStatus]);

  const isRunning = isTriggering || status === "PROCESSING";
  const showRetry =
    !isRunning && (status === "FAILED" || status === "PENDING" || !report);

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-violet-600" />
            <h1 className="text-xl font-bold text-slate-900">
              AI Verification Report
            </h1>
          </div>
          <p className="mt-1 text-sm font-medium text-slate-600">{noteTitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <VerificationBadge status={status} />
          {!isRunning && (
            <button
              type="button"
              onClick={runVerification}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-bold text-violet-700 hover:bg-violet-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {showRetry ? "Retry Verification" : "Re-verify"}
            </button>
          )}
          {isPublished && (
            <Link
              href={`/notes/${noteId}`}
              className="gradient-bg inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white"
            >
              View Live Listing
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Live Processing Progress Banner */}
      {isRunning && (
        <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-violet-700" />
            <div>
              <p className="text-sm font-bold text-violet-900">
                Verifying PDF Content with Gemini AI...
              </p>
              <p className="text-xs text-violet-700">
                {report?.pdf_type === "SCANNED" || report?.pdf_type === "MIXED"
                  ? `Detected ${report.pdf_type} PDF (${report.pages_total || pageCount || "?"} pages) — running Gemini Vision OCR & semantic analysis...`
                  : "Detecting PDF type, extracting text/images, and verifying academic relevance..."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl bg-white/90 p-3 border border-violet-100">
              <span className="text-slate-500">1. PDF Type Detection</span>
              <p className="mt-1 font-bold text-slate-900">
                {report?.pdf_type || "Inspecting pages..."}
              </p>
            </div>
            <div className="rounded-xl bg-white/90 p-3 border border-violet-100">
              <span className="text-slate-500">2. OCR / Text Extraction</span>
              <p className="mt-1 font-bold text-slate-900">
                {report?.ocr_status || "In progress..."}
              </p>
            </div>
            <div className="rounded-xl bg-white/90 p-3 border border-violet-100">
              <span className="text-slate-500">3. Pages Processed</span>
              <p className="mt-1 font-bold text-slate-900">
                {report?.pages_total
                  ? `${report.pages_processed ?? 0} / ${report.pages_total} pages`
                  : "Counting..."}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {(status === "FAILED" || triggerError || report?.processing_error) &&
        !isRunning && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3 text-rose-800">
              <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="text-sm font-bold">Verification Failed</p>
                <p className="mt-0.5 text-xs">
                  {triggerError ||
                    report?.processing_error ||
                    report?.reason ||
                    "An unexpected error occurred during verification."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={runVerification}
              className="shrink-0 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
            >
              Retry Now
            </button>
          </div>
        )}

      {/* Completed Report */}
      {report && !isRunning && status !== "FAILED" && (
        <div className="space-y-6">
          {/* Processing Metadata Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-400">
                PDF Type
              </span>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <FileScan className="h-4 w-4 text-violet-600" />
                {report.pdf_type || "TEXT"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-400">
                Pages Processed
              </span>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {report.pages_processed ?? pageCount ?? 1} /{" "}
                {report.pages_total ?? pageCount ?? 1}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-400">
                OCR / Vision Status
              </span>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {report.ocr_status === "COMPLETED"
                  ? "Gemini Vision OCR"
                  : report.ocr_status || "Text Extracted"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
              <span className="text-[11px] font-semibold uppercase text-slate-400">
                AI Model
              </span>
              <p className="mt-1 truncate text-sm font-bold text-slate-900">
                {report.model_used || "Gemini AI"}
              </p>
            </div>
          </div>

          {/* Score & Match Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 text-center shadow-xs md:col-span-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Semantic Relevance Score
              </span>
              <p className="mt-2 text-5xl font-extrabold gradient-text">
                {report.relevance_score}
                <span className="text-xl text-slate-400">/100</span>
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Status: {report.verification_status}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs md:col-span-3">
              {[
                { label: "Title Match", ok: report.title_match },
                { label: "Description Match", ok: report.description_match },
                { label: "Subject Match", ok: report.subject_match },
                { label: "Semester Match", ok: report.semester_match },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                >
                  {item.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                  )}
                  <span className="text-xs font-semibold text-slate-800">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Reason & Summary */}
          <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Verification Decision Reason
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">
                {report.reason}
              </p>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h2 className="text-sm font-bold text-slate-900">
                AI Content Summary
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {report.content_summary}
              </p>
            </div>
          </div>

          {/* Topics & Quality Issues */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Detected Academic Topics
              </h2>
              {report.detected_topics.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {report.detected_topics.map((topic) => (
                    <span
                      key={topic}
                      className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No matching topics detected.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Irrelevant Topics &amp; Quality Issues
              </h2>
              {report.irrelevant_topics.length === 0 &&
              report.quality_issues.length === 0 ? (
                <p className="mt-2 text-xs font-medium text-emerald-700">
                  No quality issues or irrelevant topics found.
                </p>
              ) : (
                <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-slate-600">
                  {report.irrelevant_topics.map((t) => (
                    <li key={t}>Irrelevant topic: {t}</li>
                  ))}
                  {report.quality_issues.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

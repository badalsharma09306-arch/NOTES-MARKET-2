"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Bot,
  Download,
  Eye,
  Flag,
  Heart,
  Loader2,
  Lock,
  ShoppingCart,
  Star,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/utils";
import { DemoCheckoutModal } from "@/components/notes/DemoCheckoutModal";

interface NoteDetailActionsProps {
  noteId: string;
  title: string;
  isFree: boolean;
  price: number;
  hasAccess: boolean;
  isOwner: boolean;
  isAuthenticated: boolean;
  initialFavorited: boolean;
  userReview: { id: string; rating: number; comment: string | null } | null;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

export function NoteDetailActions({
  noteId,
  title,
  isFree,
  price,
  hasAccess,
  isOwner,
  isAuthenticated,
  initialFavorited,
  userReview,
}: NoteDetailActionsProps) {
  const router = useRouter();
  const [favorited, setFavorited] = useState(initialFavorited);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [buying, setBuying] = useState(false);
  const [showDemoCheckout, setShowDemoCheckout] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "info"; text: string } | null>(
    null
  );

  // Review state
  const [rating, setRating] = useState(userReview?.rating || 5);
  const [comment, setComment] = useState(userReview?.comment || "");
  const [savingReview, setSavingReview] = useState(false);

  // Report state
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [sendingReport, setSendingReport] = useState(false);

  const openPdf = async (download: boolean) => {
    if (!isAuthenticated) {
      router.push(`/login?redirect=/notes/${noteId}`);
      return;
    }

    setMessage(null);
    setLoadingPdf(true);
    try {
      const res = await fetch(`/api/notes/${noteId}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ download }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "Access denied." });
        return;
      }

      if (download) {
        const a = document.createElement("a");
        a.href = data.signedUrl;
        a.download = data.fileName || "notes.pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else {
        window.open(data.signedUrl, "_blank", "noopener,noreferrer");
      }
      router.refresh();
    } catch {
      setMessage({ type: "error", text: "Failed to open PDF." });
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleBuy = async () => {
    if (!isAuthenticated) {
      router.push(`/login?redirect=/notes/${noteId}`);
      return;
    }
    setMessage(null);
    setBuying(true);

    try {
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteId }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessage({
          type: "error",
          text: data.error || "Unable to start checkout.",
        });
        return;
      }

      if (data.demoAvailable && !data.configured) {
        setShowDemoCheckout(true);
        return;
      }

      // Dynamically load Razorpay checkout script
      if (!window.Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Failed to load Razorpay SDK"));
          document.body.appendChild(script);
        });
      }

      if (!window.Razorpay) {
        throw new Error("Razorpay SDK unavailable.");
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: "NotesMarket",
        description: title,
        order_id: data.orderId,
        handler: async (response: Record<string, string>) => {
          const verifyRes = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          if (verifyRes.ok) {
            router.refresh();
          } else {
            setMessage({
              type: "error",
              text: "Payment signature verification failed.",
            });
          }
        },
      });
      rzp.open();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Checkout failed.",
      });
    } finally {
      setBuying(false);
    }
  };

  const toggleFavorite = async () => {
    if (!isAuthenticated) {
      router.push(`/login?redirect=/notes/${noteId}`);
      return;
    }

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    if (favorited) {
      await supabase
        .from("favorites")
        .delete()
        .eq("note_id", noteId)
        .eq("user_id", user.id);
      setFavorited(false);
    } else {
      await supabase
        .from("favorites")
        .insert({ note_id: noteId, user_id: user.id });
      setFavorited(true);
    }
    router.refresh();
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setSavingReview(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from("reviews").upsert(
        {
          note_id: noteId,
          user_id: user.id,
          rating,
          comment: comment.trim() || null,
        },
        { onConflict: "note_id,user_id" }
      );

      if (error) {
        setMessage({ type: "error", text: error.message });
        return;
      }
      setMessage({ type: "info", text: "Your review has been saved." });
      router.refresh();
    } finally {
      setSavingReview(false);
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    setSendingReport(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from("reports").insert({
        note_id: noteId,
        reporter_id: user.id,
        reason: reportReason.trim(),
        details: reportDetails.trim() || null,
      });

      if (error) {
        setMessage({ type: "error", text: error.message });
      } else {
        setShowReport(false);
        setReportReason("");
        setReportDetails("");
        setMessage({
          type: "info",
          text: "Report submitted. Our admin team will review it.",
        });
      }
    } finally {
      setSendingReport(false);
    }
  };

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            message.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-blue-200 bg-blue-50 text-blue-800"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Primary Action Buttons */}
      <div className="flex flex-wrap items-center gap-3">
        {hasAccess || isFree || isOwner ? (
          <>
            <button
              type="button"
              onClick={() => openPdf(false)}
              disabled={loadingPdf}
              className="gradient-bg inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-md shadow-violet-600/20 transition hover:opacity-95 disabled:opacity-60"
            >
              {loadingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
              View PDF
            </button>
            <button
              type="button"
              onClick={() => openPdf(true)}
              disabled={loadingPdf}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-800 shadow-xs transition hover:bg-slate-50"
            >
              <Download className="h-4 w-4 text-violet-600" />
              Download PDF
            </button>
            <Link
              href={`/assistant?noteId=${noteId}`}
              className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-5 py-3 text-sm font-bold text-violet-700 transition hover:bg-violet-100"
            >
              <Bot className="h-4 w-4" />
              Study with AI
            </Link>
          </>
        ) : (
          <button
            type="button"
            onClick={handleBuy}
            disabled={buying}
            className="gradient-bg inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white shadow-md shadow-violet-600/20 transition hover:opacity-95 disabled:opacity-60"
          >
            {buying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShoppingCart className="h-4 w-4" />
            )}
            Buy Now for {formatINR(price)}
          </button>
        )}

        <button
          type="button"
          onClick={toggleFavorite}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
            favorited
              ? "border-rose-200 bg-rose-50 text-rose-600"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Heart className={`h-4 w-4 ${favorited ? "fill-rose-500" : ""}`} />
          {favorited ? "Saved" : "Save"}
        </button>

        {isAuthenticated && !isOwner && (
          <button
            type="button"
            onClick={() => setShowReport(!showReport)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-xs font-semibold text-slate-500 hover:text-rose-600"
          >
            <Flag className="h-3.5 w-3.5" />
            Report
          </button>
        )}
      </div>

      {!hasAccess && !isFree && !isOwner && (
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <Lock className="h-3.5 w-3.5 text-slate-400" />
          Protected PDF. Purchase once for unlimited access in My Library &amp; AI
          Study Assistant.
        </p>
      )}

      {/* Report Modal/Inline Form */}
      {showReport && (
        <form
          onSubmit={submitReport}
          className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 space-y-3"
        >
          <h3 className="text-xs font-bold text-rose-900">Report this note</h3>
          <input
            type="text"
            required
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Reason (e.g. Wrong subject, copyright issue, unreadable pages)"
            className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs focus:outline-none"
          />
          <textarea
            rows={2}
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            placeholder="Additional details (optional)"
            className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={sendingReport}
              className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              {sendingReport ? "Submitting..." : "Submit Report"}
            </button>
            <button
              type="button"
              onClick={() => setShowReport(false)}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Write / Edit Review (only if user accessed note and isn't the uploader) */}
      {isAuthenticated && !isOwner && (hasAccess || isFree) && (
        <form
          onSubmit={submitReview}
          className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900">
            {userReview ? "Edit Your Review" : "Rate & Review These Notes"}
          </h3>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-0.5"
                aria-label={`Rate ${star} stars`}
              >
                <Star
                  className={`h-5 w-5 ${
                    star <= rating
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-300"
                  }`}
                />
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share how helpful these notes were for your exam..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={savingReview}
            className="gradient-bg rounded-xl px-4 py-2 text-xs font-bold text-white"
          >
            {savingReview
              ? "Saving..."
              : userReview
                ? "Update Review"
                : "Submit Review"}
          </button>
        </form>
      )}

      {showDemoCheckout && (
        <DemoCheckoutModal
          noteId={noteId}
          noteTitle={title}
          amount={price}
          onClose={() => setShowDemoCheckout(false)}
          onSuccess={() => {
            setShowDemoCheckout(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

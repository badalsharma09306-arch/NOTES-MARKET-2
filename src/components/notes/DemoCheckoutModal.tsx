"use client";

import { useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Landmark,
  Loader2,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/utils";

interface DemoCheckoutModalProps {
  noteId: string;
  noteTitle: string;
  amount: number;
  onClose: () => void;
  onSuccess: () => void;
}

export function DemoCheckoutModal({
  noteId,
  noteTitle,
  amount,
  onClose,
  onSuccess,
}: DemoCheckoutModalProps) {
  const [method, setMethod] = useState<"UPI" | "CARD" | "NETBANKING">("UPI");
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(false);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePay = async () => {
    setError(null);
    setPaying(true);
    try {
      const res = await fetch("/api/payments/demo-complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteId, method }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Payment failed.");
        return;
      }
      setPaymentId(data.paymentId || "demo_paid");
      setPaid(true);
      setTimeout(() => {
        onSuccess();
      }, 1200);
    } catch {
      setError("Network error while processing payment.");
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="gradient-bg flex items-center justify-between px-6 py-4 text-white">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-100">
              NotesMarket Checkout (Demo Mode)
            </p>
            <h3 className="text-base font-bold line-clamp-1">{noteTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white"
            aria-label="Close checkout"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {paid ? (
          <div className="p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h4 className="mt-4 text-xl font-extrabold text-slate-900">
              Payment Successful!
            </h4>
            <p className="mt-1 text-sm text-slate-600">
              {formatINR(amount)} paid via {method}. Unlocking your PDF...
            </p>
            {paymentId && (
              <p className="mt-2 font-mono text-[11px] text-slate-400">
                Transaction ID: {paymentId}
              </p>
            )}
          </div>
        ) : (
          <div className="p-6 space-y-5">
            <div className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
              <span className="text-xs font-semibold text-slate-600">
                Total Payable
              </span>
              <span className="text-xl font-extrabold text-slate-900">
                {formatINR(amount)}
              </span>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Select Payment Method
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { id: "UPI" as const, label: "UPI / QR", icon: Smartphone },
                  { id: "CARD" as const, label: "Card", icon: CreditCard },
                  {
                    id: "NETBANKING" as const,
                    label: "NetBanking",
                    icon: Landmark,
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMethod(opt.id)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-bold transition ${
                      method === opt.id
                        ? "border-violet-600 bg-violet-50 text-violet-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <opt.icon className="h-4 w-4" />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handlePay}
              disabled={paying}
              className="gradient-bg flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white shadow-md shadow-violet-600/20 transition hover:opacity-95 disabled:opacity-60"
            >
              {paying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing Payment...
                </>
              ) : (
                `Pay ${formatINR(amount)} Now`
              )}
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Test checkout mode for project demonstration
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

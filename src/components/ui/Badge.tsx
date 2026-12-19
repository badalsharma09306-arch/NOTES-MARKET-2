import {
  ShieldCheck,
  Clock,
  AlertTriangle,
  XCircle,
  Loader2,
  AlertOctagon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { VerificationStatus } from "@/types/database";

export function VerificationBadge({
  status,
  className,
}: {
  status: VerificationStatus;
  className?: string;
}) {
  const config: Record<
    VerificationStatus,
    { label: string; classes: string; Icon: typeof ShieldCheck; spin?: boolean }
  > = {
    APPROVED: {
      label: "AI Verified",
      classes: "bg-emerald-50 text-emerald-700 border-emerald-200",
      Icon: ShieldCheck,
    },
    NEEDS_REVIEW: {
      label: "Needs Review",
      classes: "bg-amber-50 text-amber-700 border-amber-200",
      Icon: AlertTriangle,
    },
    PENDING: {
      label: "Verifying...",
      classes: "bg-blue-50 text-blue-700 border-blue-200",
      Icon: Clock,
    },
    PROCESSING: {
      label: "Processing...",
      classes: "bg-violet-50 text-violet-700 border-violet-200",
      Icon: Loader2,
      spin: true,
    },
    REJECTED: {
      label: "Rejected",
      classes: "bg-rose-50 text-rose-700 border-rose-200",
      Icon: XCircle,
    },
    FAILED: {
      label: "Failed",
      classes: "bg-rose-50 text-rose-700 border-rose-200",
      Icon: AlertOctagon,
    },
  };

  const { label, classes, Icon, spin } = config[status] || config.PENDING;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        classes,
        className
      )}
    >
      <Icon className={cn("h-3.5 w-3.5", spin && "animate-spin")} />
      {label}
    </span>
  );
}

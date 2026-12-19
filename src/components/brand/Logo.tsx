import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  href?: string;
  showTagline?: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function Logo({
  href = "/",
  showTagline = false,
  className,
  size = "md",
}: LogoProps) {
  const iconSizes = {
    sm: "h-8 w-8",
    md: "h-9 w-9",
    lg: "h-11 w-11",
  };

  const textSizes = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-2xl",
  };

  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5 group", className)}
    >
      <div
        className={cn(
          "gradient-bg flex items-center justify-center rounded-xl text-white shadow-md shadow-violet-600/20 transition-transform duration-200 group-hover:scale-105",
          iconSizes[size]
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" />
          <path d="m9 9 2 2 4-4" />
        </svg>
      </div>
      <div className="flex flex-col">
        <span
          className={cn(
            "font-bold tracking-tight text-slate-900 leading-none",
            textSizes[size]
          )}
        >
          Notes<span className="gradient-text">Market</span>
        </span>
        {showTagline && (
          <span className="text-[11px] font-medium tracking-wide text-slate-500 mt-0.5">
            Study. Share. Earn.
          </span>
        )}
      </div>
    </Link>
  );
}

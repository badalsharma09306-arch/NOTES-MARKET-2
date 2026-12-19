import { memo } from "react";
import Link from "next/link";
import {
  BookOpen,
  Download,
  FileText,
  GraduationCap,
  Star,
  User,
} from "lucide-react";
import type { NoteWithDetails } from "@/types/database";
import { formatINR } from "@/lib/utils";
import { VerificationBadge } from "@/components/ui/Badge";

interface NoteCardProps {
  note: NoteWithDetails;
}

export const NoteCard = memo(function NoteCard({ note }: NoteCardProps) {
  return (
    <Link
      href={`/notes/${note.id}`}
      className="group flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-violet-200 hover:shadow-lg hover:shadow-violet-500/5"
    >
      {/* PDF Cover Thumbnail */}
      <div className="relative mb-4 flex h-36 flex-col justify-between overflow-hidden rounded-xl border border-slate-100 bg-gradient-to-br from-violet-50 via-white to-blue-50 p-4">
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1 text-xs font-semibold text-violet-700 shadow-xs ring-1 ring-violet-100">
            <BookOpen className="h-3.5 w-3.5" />
            {note.subject}
          </span>
          <span
            className={
              note.is_free
                ? "rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white shadow-xs"
                : "gradient-bg rounded-full px-2.5 py-0.5 text-xs font-bold text-white shadow-xs"
            }
          >
            {note.is_free ? "FREE" : formatINR(Number(note.price))}
          </span>
        </div>

        <div className="flex items-end justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <FileText className="h-4 w-4 text-violet-500" />
            <span>{note.page_count ? `${note.page_count} pages` : "PDF Document"}</span>
          </div>
          <VerificationBadge status={note.verification_status} />
        </div>
      </div>

      {/* Title & Description */}
      <h3 className="line-clamp-1 text-base font-bold text-slate-900 transition-colors group-hover:text-violet-700">
        {note.title}
      </h3>
      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
        {note.description}
      </p>

      {/* Academic Metadata */}
      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium text-slate-600">
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5">
          <GraduationCap className="h-3 w-3 text-blue-600" />
          {note.university}
        </span>
        <span className="rounded-md bg-slate-100 px-2 py-0.5">
          {note.course}
        </span>
        <span className="rounded-md bg-slate-100 px-2 py-0.5">
          {note.semester}
        </span>
      </div>

      {/* Footer: Uploader, Rating, Downloads */}
      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 truncate max-w-[140px]">
            <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate font-medium text-slate-700">
              {note.uploader?.full_name || "Student"}
            </span>
          </span>

          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {Number(note.average_rating).toFixed(1)}
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-slate-600">
              <Download className="h-3.5 w-3.5 text-slate-400" />
              {note.downloads_count}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
});

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { COURSES, LANGUAGES, POPULAR_SUBJECTS, SEMESTERS, formatFileSize } from "@/lib/utils";

const MAX_FILE_BYTES = 200 * 1024 * 1024; // 200 MB

interface UploadFormProps {
  userId: string;
  defaultUniversity?: string;
  defaultCourse?: string;
  defaultSemester?: string;
  defaultDepartment?: string;
}

export function UploadForm({
  userId,
  defaultUniversity = "",
  defaultCourse = "B.Tech",
  defaultSemester = "Semester 3",
  defaultDepartment = "",
}: UploadFormProps) {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [university, setUniversity] = useState(defaultUniversity);
  const [course, setCourse] = useState(defaultCourse || "B.Tech");
  const [department, setDepartment] = useState(defaultDepartment);
  const [semester, setSemester] = useState(defaultSemester || "Semester 3");
  const [subject, setSubject] = useState("DBMS");
  const [customSubject, setCustomSubject] = useState("");
  const [unitNumber, setUnitNumber] = useState("");
  const [language, setLanguage] = useState("English");
  const [isFree, setIsFree] = useState(true);
  const [price, setPrice] = useState("49");
  const [file, setFile] = useState<File | null>(null);

  const [stage, setStage] = useState<
    "idle" | "uploading" | "saving" | "verifying"
  >("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (
      selected.type !== "application/pdf" &&
      !selected.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Only PDF files (.pdf) are allowed.");
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setError("File size must be 200 MB or smaller.");
      return;
    }
    setFile(selected);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!file) {
      setError("Please select a PDF file to upload.");
      return;
    }

    const finalSubject =
      subject === "__custom__" ? customSubject.trim() : subject;
    if (!finalSubject) {
      setError("Please specify the subject.");
      return;
    }

    const numericPrice = isFree ? 0 : Number(price);
    if (!isFree && (Number.isNaN(numericPrice) || numericPrice < 1)) {
      setError("Paid notes must have a price of at least ₹1.");
      return;
    }

    try {
      const supabase = createClient();

      // 1. Upload PDF to private Supabase Storage bucket
      setStage("uploading");
      setProgress(25);
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `${userId}/${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("notes-pdfs")
        .upload(filePath, file, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(`Storage upload failed: ${uploadError.message}`);
      }

      setProgress(55);
      setStage("saving");

      // 2. Create note record in PENDING state (not published yet)
      const { data: noteRow, error: insertError } = await supabase
        .from("notes")
        .insert({
          uploader_id: userId,
          title: title.trim(),
          description: description.trim(),
          university: university.trim(),
          course,
          department: department.trim(),
          semester,
          subject: finalSubject,
          unit_number: unitNumber.trim() || null,
          language,
          is_free: isFree,
          price: numericPrice,
          file_path: filePath,
          file_name: file.name,
          file_size: file.size,
          verification_status: "PENDING",
          is_published: false,
        })
        .select("id")
        .single();

      if (insertError || !noteRow) {
        throw new Error(
          `Failed to save note metadata: ${insertError?.message || "Unknown error"}`
        );
      }

      // 3. Redirect to live AI verification page which drives & polls verification
      setProgress(100);
      router.push(`/verification/${noteRow.id}?autostart=1`);
      router.refresh();
    } catch (err) {
      setStage("idle");
      setProgress(0);
      setError(err instanceof Error ? err.message : "Upload failed.");
    }
  };

  const isBusy = stage !== "idle";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Upload Progress Banner */}
      {isBusy && (
        <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-5">
          <div className="flex items-center justify-between text-xs font-bold text-violet-800">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              {stage === "uploading" && "Uploading PDF to secure storage..."}
              {stage === "saving" && "Saving note metadata..."}
              {stage === "verifying" &&
                "Running Gemini AI semantic content verification..."}
            </span>
            <span>{progress}%</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-violet-200">
            <div
              className="gradient-bg h-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="md:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Notes Title *
          </label>
          <input
            type="text"
            required
            minLength={3}
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. DBMS Unit 1 Complete Notes — ER Model, Keys & Architecture"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Description *
          </label>
          <textarea
            required
            minLength={10}
            maxLength={3000}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the topics covered in this PDF (Gemini AI checks your PDF content against this description)..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            University *
          </label>
          <input
            type="text"
            required
            value={university}
            onChange={(e) => setUniversity(e.target.value)}
            placeholder="e.g. Delhi University, VTU, Anna University"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Department *
          </label>
          <input
            type="text"
            required
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="e.g. Computer Science & Engineering"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Course *
          </label>
          <select
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
          >
            {COURSES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Semester *
          </label>
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
          >
            {SEMESTERS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Subject *
          </label>
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
          >
            {POPULAR_SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
            <option value="__custom__">Other Subject...</option>
          </select>
          {subject === "__custom__" && (
            <input
              type="text"
              required
              value={customSubject}
              onChange={(e) => setCustomSubject(e.target.value)}
              placeholder="Enter subject name"
              className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-violet-500 focus:outline-none"
            />
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Unit Number (Optional)
            </label>
            <input
              type="text"
              value={unitNumber}
              onChange={(e) => setUnitNumber(e.target.value)}
              placeholder="e.g. Unit 1"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Language *
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Pricing */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
          Pricing
        </label>
        <div className="mt-3 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setIsFree(true)}
            className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
              isFree
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            Free Notes (₹0)
          </button>
          <button
            type="button"
            onClick={() => setIsFree(false)}
            className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
              !isFree
                ? "border-violet-600 bg-violet-600 text-white"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            Paid Notes (Earn ₹)
          </button>

          {!isFree && (
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-700">₹</span>
              <input
                type="number"
                min={1}
                max={10000}
                step="1"
                required={!isFree}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-28 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold focus:border-violet-500 focus:outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* PDF File Dropzone */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
          PDF Document * (Max 200 MB)
        </label>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/50 p-8 text-center transition hover:border-violet-400 hover:bg-violet-50/30">
          {file ? (
            <div className="flex flex-col items-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-slate-900">
                {file.name}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatFileSize(file.size)} • Click to replace
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                <UploadCloud className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-800">
                Click to select a PDF file
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Text-searchable academic PDFs up to 200 MB
              </p>
            </div>
          )}
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 text-xs text-blue-800">
        <span className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-blue-600" />
          Notes are not published until Gemini AI verifies content relevance.
        </span>
        <FileText className="hidden h-4 w-4 shrink-0 sm:block" />
      </div>

      <button
        type="submit"
        disabled={isBusy}
        className="gradient-bg flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white shadow-md shadow-violet-600/20 transition hover:opacity-95 disabled:opacity-60"
      >
        {isBusy && <Loader2 className="h-4 w-4 animate-spin" />}
        Upload &amp; Run AI Verification
      </button>
    </form>
  );
}

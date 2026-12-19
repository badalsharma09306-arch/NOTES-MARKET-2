import { requireSession } from "@/lib/auth/session";
import { UploadForm } from "@/components/notes/UploadForm";

export default async function UploadPage() {
  const session = await requireSession();

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold text-slate-900">Upload Study Notes</h1>
      <p className="mt-1 text-sm text-slate-600">
        Share your lecture notes, lab manuals, or exam guides. Our Gemini AI
        engine will verify your PDF before publishing it to the marketplace.
      </p>

      <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8">
        <UploadForm
          userId={session.userId}
          defaultUniversity={session.profile?.university || ""}
          defaultCourse={session.profile?.course || "B.Tech"}
          defaultSemester={session.profile?.semester || "Semester 3"}
          defaultDepartment={session.profile?.department || ""}
        />
      </div>
    </div>
  );
}

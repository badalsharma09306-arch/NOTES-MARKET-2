import { requireSession } from "@/lib/auth/session";
import { ProfileForm } from "@/components/dashboard/ProfileForm";

export default async function ProfilePage() {
  const session = await requireSession();

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900">Student Profile</h1>
      <p className="mt-1 text-sm text-slate-600">
        Keep your university, course, and semester up to date for better note
        recommendations.
      </p>

      <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <ProfileForm profile={session.profile} />
      </div>
    </div>
  );
}

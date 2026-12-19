import { requireSession } from "@/lib/auth/session";
import { DashboardShell } from "@/components/layout/DashboardShell";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();

  return (
    <DashboardShell
      profile={session.profile}
      email={session.email}
      isAdmin={session.isAdmin}
      unreadNotifications={session.unreadNotifications}
    >
      {children}
    </DashboardShell>
  );
}

import { myEntity } from "@/lib/entities";
import { requireStaff } from "@/lib/auth";
import { isMailConfigured } from "@/lib/mail";
import { permsFor, roleLabel } from "@/lib/permissions";
import { badgesFor } from "@/lib/badges";
import { Sidebar } from "@/components/Sidebar";
import { ChatDock } from "@/components/ChatDock";
import { getCompany } from "@/lib/company";
import { Suspense } from "react";
import { ActivityBar } from "@/components/ActivityBar";
import { Toaster } from "@/components/Toaster";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const [p, badges, c] = await Promise.all([permsFor(user), badgesFor(user.id, user.role), getCompany()]);
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Suspense fallback={null}><ActivityBar /></Suspense>
      <Sidebar
        user={{ name: user.name, role: user.role, roleLabel: roleLabel(user.role) }}
        mail={isMailConfigured()}
        badges={badges}
        show={{ quotes: p.canViewQuotes, questionnaires: p.canManageQuestionnaires, signatures: p.canSendSignatures, accounting: !!(await myEntity(user.id)), chat: c.teamChat }}
      />
      <main className="min-w-0 flex-1 px-4 pt-6 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:px-8 md:py-8 print:p-0">{children}</main>
      {c.teamChat && <ChatDock />}
      <Toaster />
    </div>
  );
}

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";
import { ensureDefaultCategories } from "@/server/categories";
import { materializeRecurring } from "@/server/recurring";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  await ensureDefaultCategories(session.user.id);
  await materializeRecurring(session.user.id);

  return <AppShell userName={session.user.name ?? session.user.email ?? "Account"}>{children}</AppShell>;
}

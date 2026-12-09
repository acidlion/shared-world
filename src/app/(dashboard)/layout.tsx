import { redirect } from "next/navigation";
import { AppHeader, MobileBottomNav, RealtimeSync } from "@/components/shared";
import { getAuthorizedUser } from "@/lib/auth/supabase-server";
import { userRepo } from "@/repositories";

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const authUser = await getAuthorizedUser();

  if (!authUser) {
    redirect("/login");
  }

  const profile = await userRepo.findById(authUser.id);
  const email = profile?.email ?? authUser.email ?? "";
  const displayName =
    profile?.displayName ?? email.split("@")[0] ?? "Usuario";

  return (
    <div className="flex min-h-screen flex-col bg-muted/20">
      <RealtimeSync />
      <AppHeader displayName={displayName} email={email} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-10">
        {children}
      </main>

      <MobileBottomNav />
    </div>
  );
}
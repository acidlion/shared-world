import { Suspense } from "react";
import { LogOut, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAuthorizedUser } from "@/lib/auth/supabase-server";

async function AuthorizedHomeCard() {
  const user = await getAuthorizedUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <Card className="w-full max-w-lg">
      <CardHeader className="space-y-2">
        <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="h-5 w-5" />
          <span className="text-sm font-medium">Sesión autorizada</span>
        </div>
        <CardTitle>Bienvenido a Shared World</CardTitle>
        <CardDescription>
          Autenticación restringida verificada correctamente para{" "}
          <span className="font-medium text-foreground">{user.email}</span>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action="/api/auth/signout" method="post">
          <Button type="submit" variant="outline">
            <LogOut className="mr-2 h-4 w-4" />
            Cerrar sesión
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function DashboardHomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <Suspense
        fallback={
          <div className="h-44 w-full max-w-lg animate-pulse rounded-xl bg-muted/60" />
        }
      >
        <AuthorizedHomeCard />
      </Suspense>
    </main>
  );
}
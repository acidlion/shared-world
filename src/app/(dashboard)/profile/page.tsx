import { LogOut } from "lucide-react";
import { redirect } from "next/navigation";
import { PageHeader, UserAvatar } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { getAuthorizedUser } from "@/lib/auth/supabase-server";
import { userRepo } from "@/repositories";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const authUser = await getAuthorizedUser();

  if (!authUser) {
    redirect("/login");
  }

  const profile = await userRepo.findById(authUser.id);
  const email = profile?.email ?? authUser.email ?? "";
  const displayName =
    profile?.displayName ?? email.split("@")[0] ?? "Usuario";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Mi perfil"
        description="Personaliza cómo te ve tu compañero en recomendaciones y reseñas."
      />

      <Card>
        <CardHeader className="flex flex-row items-center gap-4">
          <UserAvatar name={displayName} size="lg" />
          <div className="min-w-0">
            <CardTitle className="truncate">{displayName}</CardTitle>
            <CardDescription className="truncate">{email}</CardDescription>
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="pt-6">
          <ProfileForm initialDisplayName={displayName} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sesión</CardTitle>
          <CardDescription>
            Cierra tu sesión activa en este dispositivo.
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
    </div>
  );
}
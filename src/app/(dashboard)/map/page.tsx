import { redirect } from "next/navigation";
import { MapWorkspace } from "@/components/map";
import { getAuthorizedUser } from "@/lib/auth/supabase-server";
import { gastronomyService } from "@/services";

export default async function MapPage() {
  const authUser = await getAuthorizedUser();

  if (!authUser) {
    redirect("/login");
  }

  const countries = await gastronomyService.listCountriesProgress();

  return <MapWorkspace countries={countries} />;
}
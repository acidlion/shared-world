import { redirect } from "next/navigation";
import { DatesWorkspace } from "@/components/dates";
import { getAuthorizedUser } from "@/lib/auth/supabase-server";
import { dateService } from "@/services";

export default async function DatesPage() {
  const authUser = await getAuthorizedUser();

  if (!authUser) {
    redirect("/login");
  }

  const items = await dateService.listDates();

  return <DatesWorkspace items={items} />;
}
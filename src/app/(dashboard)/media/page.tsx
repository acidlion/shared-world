import { redirect } from "next/navigation";
import { MediaWorkspace } from "@/components/media";
import { getAuthorizedUser } from "@/lib/auth/supabase-server";
import { userRepo } from "@/repositories";
import { mediaService } from "@/services";

export default async function MediaPage() {
  const authUser = await getAuthorizedUser();

  if (!authUser) {
    redirect("/login");
  }

  const [items, users] = await Promise.all([
    mediaService.listMedia(),
    userRepo.findAll(),
  ]);

  return (
    <MediaWorkspace
      items={items}
      users={users}
      currentUserId={authUser.id}
    />
  );
}
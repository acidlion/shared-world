"use server";

import { revalidatePath } from "next/cache";
import { getAuthorizedUser } from "@/lib/auth/supabase-server";
import { formatZodFieldErrors, updateProfileSchema } from "@/lib/validations";
import { userRepo } from "@/repositories";
import type { ActionResult } from "@/types";

/**
 * Actualiza el nombre visible del usuario autenticado y revalida el App Shell.
 */
export async function updateDisplayNameAction(input: {
  displayName: string;
}): Promise<ActionResult<{ displayName: string }>> {
  const authUser = await getAuthorizedUser();

  if (!authUser) {
    return {
      ok: false,
      error: "Tu sesión expiró. Inicia sesión nuevamente.",
    };
  }

  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "El nombre no es válido.",
      fieldErrors: formatZodFieldErrors(parsed.error),
    };
  }

  const updated = await userRepo.updateDisplayName(
    authUser.id,
    parsed.data.displayName
  );

  if (!updated) {
    return {
      ok: false,
      error: "No se encontró tu perfil en la base de datos.",
    };
  }

  revalidatePath("/", "layout");

  return {
    ok: true,
    data: { displayName: updated.displayName },
  };
}
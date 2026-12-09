"use server";

import { revalidatePath } from "next/cache";
import { getAuthorizedUser } from "@/lib/auth/supabase-server";
import {
  dateService,
  isDomainError,
  type CreateDateIdeaServiceInput,
  type DateFiltersServiceInput,
  type SetDateStatusServiceInput,
  type UpdateDateIdeaServiceInput,
} from "@/services";
import type {
  ActionResult,
  DateIdeaRecord,
  DateIdeaWithCreator,
} from "@/types";

const UNAUTHORIZED_ERROR = "Tu sesión expiró. Inicia sesión nuevamente.";

function handleActionError<T>(
  error: unknown,
  fallbackMessage: string
): ActionResult<T> {
  if (isDomainError(error)) {
    return error.fieldErrors !== undefined
      ? { ok: false, error: error.message, fieldErrors: error.fieldErrors }
      : { ok: false, error: error.message };
  }

  console.error("[Dates Action Error]", error);
  return { ok: false, error: fallbackMessage };
}

function revalidateDateViews(): void {
  revalidatePath("/dates");
  revalidatePath("/");
}

export async function listDateIdeasAction(
  filters: DateFiltersServiceInput = {}
): Promise<ActionResult<DateIdeaWithCreator[]>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const items = await dateService.listDates(filters);
    return { ok: true, data: items };
  } catch (error) {
    return handleActionError(error, "No se pudieron cargar las citas.");
  }
}

export async function createDateIdeaAction(
  input: CreateDateIdeaServiceInput
): Promise<ActionResult<DateIdeaRecord>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const created = await dateService.createDate(input, authUser.id);
    revalidateDateViews();
    return { ok: true, data: created };
  } catch (error) {
    return handleActionError(error, "No se pudo registrar la cita.");
  }
}

export async function updateDateIdeaAction(
  input: UpdateDateIdeaServiceInput
): Promise<ActionResult<DateIdeaRecord>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const updated = await dateService.updateDate(input);
    revalidateDateViews();
    return { ok: true, data: updated };
  } catch (error) {
    return handleActionError(error, "No se pudo actualizar la cita.");
  }
}

export async function setDateStatusAction(
  input: SetDateStatusServiceInput
): Promise<ActionResult<DateIdeaRecord>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const updated = await dateService.setDateStatus(input);
    revalidateDateViews();
    return { ok: true, data: updated };
  } catch (error) {
    return handleActionError(error, "No se pudo cambiar el estado de la cita.");
  }
}

export async function deleteDateIdeaAction(
  id: string
): Promise<ActionResult<null>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    await dateService.deleteDate(id);
    revalidateDateViews();
    return { ok: true, data: null };
  } catch (error) {
    return handleActionError(error, "No se pudo eliminar la cita.");
  }
}

export async function pickRandomDateAction(
  filters: Omit<DateFiltersServiceInput, "status"> = {}
): Promise<ActionResult<DateIdeaWithCreator | null>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const picked = await dateService.pickRandomProposedDate(filters);
    return { ok: true, data: picked };
  } catch (error) {
    return handleActionError(error, "No se pudo sortear una cita.");
  }
}
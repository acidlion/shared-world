"use server";

import { revalidatePath } from "next/cache";
import { getAuthorizedUser } from "@/lib/auth/supabase-server";
import {
  gastronomyService,
  isDomainError,
  type CreateGastronomyLogServiceInput,
  type UpdateGastronomyLogServiceInput,
} from "@/services";
import type {
  ActionResult,
  CountryDetail,
  GastronomyLogRecord,
} from "@/types";

const UNAUTHORIZED_ERROR = "Tu sesión expiró. Inicia sesión nuevamente.";

/**
 * Traduce errores de dominio a ActionResult sin exponer detalles internos.
 */
function handleActionError<T>(
  error: unknown,
  fallbackMessage: string
): ActionResult<T> {
  if (isDomainError(error)) {
    return error.fieldErrors !== undefined
      ? { ok: false, error: error.message, fieldErrors: error.fieldErrors }
      : { ok: false, error: error.message };
  }

  console.error("[Gastronomy Action Error]", error);
  return { ok: false, error: fallbackMessage };
}

function revalidateMapViews(): void {
  revalidatePath("/map");
  revalidatePath("/");
}

/**
 * Obtiene el progreso actualizado de un país junto con su bitácora ordenada por fecha.
 */
export async function getCountryDetailAction(
  isoCode: string
): Promise<ActionResult<CountryDetail>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const detail = await gastronomyService.getCountryDetail(isoCode);
    return { ok: true, data: detail };
  } catch (error) {
    return handleActionError(
      error,
      "No se pudo cargar el historial de este país."
    );
  }
}

/**
 * Registra una nueva experiencia gastronómica (desbloquea el país si era su primera visita).
 */
export async function createGastronomyLogAction(
  input: CreateGastronomyLogServiceInput
): Promise<ActionResult<GastronomyLogRecord>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const created = await gastronomyService.createLog(input, authUser.id);
    revalidateMapViews();
    return { ok: true, data: created };
  } catch (error) {
    return handleActionError(
      error,
      "No se pudo registrar la experiencia gastronómica."
    );
  }
}

/**
 * Edita los datos de un platillo ya registrado.
 */
export async function updateGastronomyLogAction(
  input: UpdateGastronomyLogServiceInput
): Promise<ActionResult<GastronomyLogRecord>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const updated = await gastronomyService.updateLog(input);
    revalidateMapViews();
    return { ok: true, data: updated };
  } catch (error) {
    return handleActionError(
      error,
      "No se pudo actualizar el registro gastronómico."
    );
  }
}

/**
 * Elimina un registro gastronómico (si era el último, el país vuelve a estado bloqueado).
 */
export async function deleteGastronomyLogAction(
  id: string
): Promise<ActionResult<null>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    await gastronomyService.deleteLog(id);
    revalidateMapViews();
    return { ok: true, data: null };
  } catch (error) {
    return handleActionError(
      error,
      "No se pudo eliminar el registro gastronómico."
    );
  }
}
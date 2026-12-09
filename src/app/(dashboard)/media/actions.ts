"use server";

import { revalidatePath } from "next/cache";
import { getAuthorizedUser } from "@/lib/auth/supabase-server";
import {
  isDomainError,
  mediaService,
  type CreateMediaServiceInput,
  type MediaFiltersServiceInput,
  type UpdateMediaServiceInput,
  type UpdateMediaStatusServiceInput,
  type UpsertMediaReviewServiceInput,
} from "@/services";
import type {
  ActionResult,
  MediaItemRecord,
  MediaItemWithDetails,
  MediaReviewRecord,
} from "@/types";

const UNAUTHORIZED_ERROR = "Tu sesión expiró. Inicia sesión nuevamente.";

/**
 * Traduce errores controlados de dominio a ActionResult sin filtrar detalles internos.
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

  console.error("[Media Action Error]", error);
  return { ok: false, error: fallbackMessage };
}

function revalidateMediaViews(): void {
  revalidatePath("/media");
  revalidatePath("/");
}

/**
 * Crea un nuevo elemento multimedia en estado 'pending' asignado al usuario activo.
 */
export async function createMediaAction(
  input: CreateMediaServiceInput
): Promise<ActionResult<MediaItemRecord>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const created = await mediaService.createMedia(input, authUser.id);
    revalidateMediaViews();
    return { ok: true, data: created };
  } catch (error) {
    return handleActionError(
      error,
      "No se pudo agregar el elemento a la lista."
    );
  }
}

/**
 * Actualiza campos de un elemento existente (título, categoría, estado, enlaces o notas).
 */
export async function updateMediaAction(
  input: UpdateMediaServiceInput
): Promise<ActionResult<MediaItemRecord>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const updated = await mediaService.updateMedia(input);
    revalidateMediaViews();
    return { ok: true, data: updated };
  } catch (error) {
    return handleActionError(error, "No se pudo actualizar el elemento.");
  }
}

/**
 * Cambio rápido de estado manteniendo automáticamente completedAt en servidor.
 */
export async function updateMediaStatusAction(
  input: UpdateMediaStatusServiceInput
): Promise<ActionResult<MediaItemRecord>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const updated = await mediaService.updateMediaStatus(input);
    revalidateMediaViews();
    return { ok: true, data: updated };
  } catch (error) {
    return handleActionError(error, "No se pudo cambiar el estado.");
  }
}

/**
 * Elimina un elemento multimedia y en cascada sus reseñas asociadas.
 */
export async function deleteMediaAction(
  id: string
): Promise<ActionResult<null>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    await mediaService.deleteMedia(id);
    revalidateMediaViews();
    return { ok: true, data: null };
  } catch (error) {
    return handleActionError(error, "No se pudo eliminar el elemento.");
  }
}

/**
 * Crea o actualiza la reseña personal del usuario autenticado sin tocar la del compañero.
 */
export async function upsertMediaReviewAction(
  input: UpsertMediaReviewServiceInput
): Promise<ActionResult<MediaReviewRecord>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const saved = await mediaService.upsertReview(input, authUser.id);
    revalidateMediaViews();
    return { ok: true, data: saved };
  } catch (error) {
    return handleActionError(error, "No se pudo guardar tu reseña.");
  }
}

/**
 * Elimina únicamente la reseña propia del usuario autenticado sobre un elemento.
 */
export async function deleteMyReviewAction(
  mediaItemId: string
): Promise<ActionResult<null>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    await mediaService.deleteMyReview(mediaItemId, authUser.id);
    revalidateMediaViews();
    return { ok: true, data: null };
  } catch (error) {
    return handleActionError(error, "No se pudo eliminar tu reseña.");
  }
}

/**
 * Selecciona al azar un elemento pendiente respetando los filtros activos (RF-04).
 */
export async function pickRandomMediaAction(
  filters: Omit<MediaFiltersServiceInput, "status"> = {}
): Promise<ActionResult<MediaItemWithDetails | null>> {
  const authUser = await getAuthorizedUser();
  if (!authUser) {
    return { ok: false, error: UNAUTHORIZED_ERROR };
  }

  try {
    const picked = await mediaService.pickRandomPendingMedia(filters);
    return { ok: true, data: picked };
  } catch (error) {
    return handleActionError(
      error,
      "No se pudo realizar el sorteo de pendientes."
    );
  }
}
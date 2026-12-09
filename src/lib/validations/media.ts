import { z } from "zod";
import { MEDIA_CATEGORIES, MEDIA_STATUSES } from "@/types";
import {
  optionalNullableHttpUrl,
  optionalNullableText,
  ratingSchema,
  uuidSchema,
} from "./common";

export const mediaCategorySchema = z.enum(MEDIA_CATEGORIES);
export const mediaStatusSchema = z.enum(MEDIA_STATUSES);

const mediaTitleSchema = z
  .string()
  .trim()
  .min(1, "El título es obligatorio.")
  .max(255, "El título no puede exceder 255 caracteres.");

/**
 * Alta de un nuevo elemento en la lista compartida (RF-02).
 * El estado inicial siempre se fuerza a 'pending' en el servidor.
 */
export const createMediaItemSchema = z.object({
  title: mediaTitleSchema,
  category: mediaCategorySchema,
  externalUrl: optionalNullableHttpUrl,
  coverUrl: optionalNullableHttpUrl,
  notes: optionalNullableText(2000),
});

/**
 * Edición parcial de un elemento existente (RF-02 / RF-03).
 */
export const updateMediaItemSchema = z
  .object({
    id: uuidSchema,
    title: mediaTitleSchema.optional(),
    category: mediaCategorySchema.optional(),
    status: mediaStatusSchema.optional(),
    externalUrl: optionalNullableHttpUrl,
    coverUrl: optionalNullableHttpUrl,
    notes: optionalNullableText(2000),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.category !== undefined ||
      data.status !== undefined ||
      data.externalUrl !== undefined ||
      data.coverUrl !== undefined ||
      data.notes !== undefined,
    "Debes incluir al menos un campo para actualizar."
  );

/**
 * Cambio rápido de estado (Pendiente -> En progreso -> Completado).
 */
export const updateMediaStatusSchema = z.object({
  id: uuidSchema,
  status: mediaStatusSchema,
});

/**
 * Filtros combinados para búsqueda, listado y selección aleatoria (RF-04).
 */
export const mediaFiltersSchema = z.object({
  search: z
    .string()
    .trim()
    .max(120, "La búsqueda no puede exceder 120 caracteres.")
    .optional(),
  category: mediaCategorySchema.optional(),
  status: mediaStatusSchema.optional(),
  proposedBy: uuidSchema.optional(),
});

/**
 * Alta o actualización de la calificación/reseña individual del usuario activo (RF-03).
 */
export const upsertMediaReviewSchema = z.object({
  mediaItemId: uuidSchema,
  rating: ratingSchema,
  comment: optionalNullableText(1500),
});

export type CreateMediaItemInput = z.infer<typeof createMediaItemSchema>;
export type UpdateMediaItemInput = z.infer<typeof updateMediaItemSchema>;
export type UpdateMediaStatusInput = z.infer<typeof updateMediaStatusSchema>;
export type MediaFiltersInput = z.infer<typeof mediaFiltersSchema>;
export type UpsertMediaReviewInput = z.infer<typeof upsertMediaReviewSchema>;
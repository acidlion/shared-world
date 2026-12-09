import { z } from "zod";
import {
  countryIsoSchema,
  isoDateSchema,
  optionalNullableText,
  ratingSchema,
  uuidSchema,
} from "./common";

const dishNameSchema = z
  .string()
  .trim()
  .min(1, "El nombre del platillo es obligatorio.")
  .max(150, "El nombre del platillo no puede exceder 150 caracteres.");

const optionalNullableRating = z.union([
  ratingSchema,
  z.null(),
  z.undefined(),
]);

/**
 * Registro de una experiencia gastronómica asociada a un país (RF-06 / RF-07).
 */
export const createGastronomyLogSchema = z.object({
  countryIso: countryIsoSchema,
  dishName: dishNameSchema,
  venueName: optionalNullableText(150),
  isHomemade: z.boolean().default(false),
  eatenAt: isoDateSchema,
  sharedRating: optionalNullableRating,
  notes: optionalNullableText(2000),
});

/**
 * Edición parcial de una experiencia gastronómica existente (RF-07).
 */
export const updateGastronomyLogSchema = z
  .object({
    id: uuidSchema,
    dishName: dishNameSchema.optional(),
    venueName: optionalNullableText(150),
    isHomemade: z.boolean().optional(),
    eatenAt: isoDateSchema.optional(),
    sharedRating: optionalNullableRating,
    notes: optionalNullableText(2000),
  })
  .refine(
    (data) =>
      data.dishName !== undefined ||
      data.venueName !== undefined ||
      data.isHomemade !== undefined ||
      data.eatenAt !== undefined ||
      data.sharedRating !== undefined ||
      data.notes !== undefined,
    "Debes incluir al menos un campo para actualizar."
  );

export type CreateGastronomyLogInput = z.infer<typeof createGastronomyLogSchema>;
export type UpdateGastronomyLogInput = z.infer<typeof updateGastronomyLogSchema>;
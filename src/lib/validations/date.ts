import { z } from "zod";
import { DATE_STATUSES } from "@/types";
import { isoDateSchema, optionalNullableText, uuidSchema } from "./common";

const dateTitleSchema = z
  .string()
  .trim()
  .min(2, "El título debe tener al menos 2 caracteres.")
  .max(120, "El título no puede exceder 120 caracteres.");

const dateLocationSchema = z
  .string()
  .trim()
  .min(2, "Indica el lugar o zona de la cita.")
  .max(160, "El lugar no puede exceder 160 caracteres.");

export const dateStatusSchema = z.enum(DATE_STATUSES);

export const createDateIdeaSchema = z.object({
  title: dateTitleSchema,
  location: dateLocationSchema,
  description: optionalNullableText(1000),
});

export const updateDateIdeaSchema = z
  .object({
    id: uuidSchema,
    title: dateTitleSchema.optional(),
    location: dateLocationSchema.optional(),
    description: optionalNullableText(1000),
    status: dateStatusSchema.optional(),
    completedOn: isoDateSchema.nullable().optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.location !== undefined ||
      data.description !== undefined ||
      data.status !== undefined ||
      data.completedOn !== undefined,
    "Debes incluir al menos un campo para actualizar."
  );

export const setDateStatusSchema = z.object({
  id: uuidSchema,
  status: dateStatusSchema,
  completedOn: isoDateSchema.nullable().optional(),
});

export const dateFiltersSchema = z.object({
  status: dateStatusSchema.optional(),
  search: z
    .string()
    .trim()
    .max(120, "La búsqueda no puede exceder 120 caracteres.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
});

export type CreateDateIdeaInput = z.infer<typeof createDateIdeaSchema>;
export type UpdateDateIdeaInput = z.infer<typeof updateDateIdeaSchema>;
export type SetDateStatusInput = z.infer<typeof setDateStatusSchema>;
export type DateFiltersInput = z.infer<typeof dateFiltersSchema>;
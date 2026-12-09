import { z } from "zod";

/**
 * Validación para editar el nombre visible del usuario autenticado.
 */
export const updateProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(80, "El nombre no puede exceder 80 caracteres."),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
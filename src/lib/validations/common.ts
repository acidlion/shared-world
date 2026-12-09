import { z } from "zod";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ISO_ALPHA2_REGEX = /^[A-Z]{2}$/;
const MAX_URL_LENGTH = 2048;

/**
 * Valida que una cadena YYYY-MM-DD represente una fecha real del calendario
 * (por ejemplo, rechaza 2026-02-30).
 */
export function isValidIsoCalendarDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) {
    return false;
  }

  const parts = value.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];

  if (year === undefined || month === undefined || day === undefined) {
    return false;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Comprueba que una URL use exclusivamente los protocolos http o https.
 */
function isSafeHttpUrl(value: string): boolean {
  if (value.length > MAX_URL_LENGTH) {
    return false;
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const uuidSchema = z
  .string()
  .trim()
  .uuid("El identificador debe ser un UUID válido.");

export const countryIsoSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    ISO_ALPHA2_REGEX,
    "El código de país debe tener 2 letras en formato ISO-3166 (ej. MX, JP)."
  );

export const isoDateSchema = z
  .string()
  .trim()
  .refine(
    isValidIsoCalendarDate,
    "La fecha debe tener formato AAAA-MM-DD y ser una fecha válida."
  );

export const ratingSchema = z
  .number()
  .int("La calificación debe ser un número entero.")
  .min(1, "La calificación mínima es 1.")
  .max(5, "La calificación máxima es 5.");

/**
 * Texto opcional que distingue entre:
 * - undefined: campo omitido (útil en actualizaciones parciales)
 * - null o "": limpiar valor en base de datos -> null
 * - texto válido: recortado y validado contra maxLength
 */
export function optionalNullableText(maxLength: number) {
  return z
    .union([z.string(), z.null(), z.undefined()])
    .transform((value) => {
      if (value === undefined) {
        return undefined;
      }
      if (value === null) {
        return null;
      }
      const trimmed = value.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine(
      (value) =>
        value === undefined || value === null || value.length <= maxLength,
      `No puede exceder ${maxLength} caracteres.`
    );
}

/**
 * URL opcional con la misma semántica undefined / null que optionalNullableText.
 */
export const optionalNullableHttpUrl = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((value) => {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine(
    (value) => value === undefined || value === null || isSafeHttpUrl(value),
    "La URL debe ser válida y comenzar con http:// o https://."
  );

/**
 * Convierte los errores de Zod en un diccionario { campo: [mensajes] }
 * listo para devolver en ActionResult y mostrar en formularios.
 */
export function formatZodFieldErrors(
  error: z.ZodError
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key =
      issue.path.length > 0 ? issue.path.map(String).join(".") : "_form";
    const existing = fieldErrors[key] ?? [];
    existing.push(issue.message);
    fieldErrors[key] = existing;
  }

  return fieldErrors;
}
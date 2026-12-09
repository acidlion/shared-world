export type DomainErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT"
  | "UNAUTHORIZED";

/**
 * Error controlado de la capa de servicios con código semántico
 * y detalle opcional por campo proveniente de Zod.
 */
export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(
    code: DomainErrorCode,
    message: string,
    fieldErrors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "DomainError";
    this.code = code;

    if (fieldErrors !== undefined) {
      this.fieldErrors = fieldErrors;
    }
  }
}

export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError;
}
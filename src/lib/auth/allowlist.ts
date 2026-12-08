/**
 * Obtiene y normaliza la lista de correos permitidos desde la variable de entorno.
 * Siempre retorna los correos en minúsculas y sin espacios alrededor.
 */
export function getAllowedEmails(): string[] {
  const raw = process.env.ALLOWED_EMAILS ?? "";

  return Array.from(
    new Set(
      raw
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter((email) => email.length > 0)
    )
  );
}

/**
 * Comprueba si un correo electrónico pertenece a la lista blanca de 2 usuarios.
 */
export function isEmailAllowed(email: string | null | undefined): boolean {
  if (!email) {
    return false;
  }

  const normalized = email.trim().toLowerCase();
  const allowed = getAllowedEmails();

  // Protección defensiva: si la lista blanca no tiene exactamente 2 cuentas, deniega todo acceso
  if (allowed.length !== 2) {
    return false;
  }

  return allowed.includes(normalized);
}
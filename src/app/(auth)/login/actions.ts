"use server";

import { z } from "zod";
import { isEmailAllowed } from "@/lib/auth/allowlist";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";

export type LoginFormState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; email: string };

const magicLinkSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Ingresa un correo electrónico válido."),
  next: z.string().optional(),
});

/**
 * Permite únicamente rutas internas relativas para evitar redirecciones abiertas.
 */
function sanitizeNextPath(rawNext: string | undefined): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/";
  }

  return rawNext;
}

/**
 * Envía un enlace mágico de acceso únicamente si el correo pertenece a la lista blanca.
 */
export async function requestMagicLink(
  _previousState: LoginFormState,
  formData: FormData
): Promise<LoginFormState> {
  const parsed = magicLinkSchema.safeParse({
    email: formData.get("email"),
    next: typeof formData.get("next") === "string" ? formData.get("next") : undefined,
  });

  if (!parsed.success) {
    const firstError =
      parsed.error.issues[0]?.message ?? "Ingresa un correo electrónico válido.";
    return { status: "error", message: firstError };
  }

  const { email } = parsed.data;
  const nextPath = sanitizeNextPath(parsed.data.next);

  // Primera barrera: rechaza correos no autorizados antes de solicitar envío SMTP
  if (!isEmailAllowed(email)) {
    return {
      status: "error",
      message: "Acceso denegado: este correo no está autorizado para ingresar.",
    };
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  ).replace(/\/+$/, "");

  const callbackUrl = new URL("/api/auth/callback", appUrl);
  if (nextPath !== "/") {
    callbackUrl.searchParams.set("next", nextPath);
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: callbackUrl.toString(),
    },
  });

  if (error) {
    console.error("[Auth Magic Link Error]", {
      status: error.status,
      code: error.code,
      message: error.message,
    });
    
    const isRateLimit =
      error.status === 429 || error.message.toLowerCase().includes("rate limit");

    return {
      status: "error",
      message: isRateLimit
        ? "Se alcanzó el límite temporal de envíos. Espera unos minutos e inténtalo de nuevo."
        : "No fue posible enviar el enlace de acceso. Verifica la configuración de Supabase Auth.",
    };
  }

  return { status: "success", email };
}
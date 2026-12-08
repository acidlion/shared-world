import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isEmailAllowed } from "@/lib/auth/allowlist";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";

const VALID_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

/**
 * Resuelve el origen público correcto tanto en desarrollo local como detrás del proxy de Vercel.
 */
function resolveOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";

  if (!isLocalEnv && forwardedHost) {
    return `https://${forwardedHost}`;
  }

  return request.nextUrl.origin;
}

/**
 * Evita redirecciones abiertas permitiendo únicamente rutas internas relativas.
 */
function resolveSafeNextPath(nextParam: string | null): string {
  if (!nextParam || !nextParam.startsWith("/") || nextParam.startsWith("//")) {
    return "/";
  }

  return nextParam;
}

/**
 * Recibe el retorno de Supabase Auth (código OAuth/PKCE o token_hash de Magic Link),
 * valida la sesión contra ALLOWED_EMAILS y redirige al dashboard o a /login con error.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const nextPath = resolveSafeNextPath(searchParams.get("next"));
  const origin = resolveOrigin(request);

  const supabase = await createSupabaseServerClient();
  let authFailed = true;

  if (code) {
    // Flujo PKCE (usado por Google OAuth y enlaces mágicos con PKCE)
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    authFailed = Boolean(error);
  } else if (tokenHash && rawType && VALID_OTP_TYPES.has(rawType as EmailOtpType)) {
    // Flujo OTP directo por token_hash (plantillas de correo con token_hash)
    const { error } = await supabase.auth.verifyOtp({
      type: rawType as EmailOtpType,
      token_hash: tokenHash,
    });
    authFailed = Boolean(error);
  }

  if (authFailed) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  // Verifica la identidad del usuario recién autenticado directamente contra Supabase Auth
  const { data, error: userError } = await supabase.auth.getUser();

  if (userError || !data.user || !isEmailAllowed(data.user.email)) {
    // Revoca inmediatamente la sesión si el correo no pertenece a la lista blanca
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=unauthorized`);
  }

  return NextResponse.redirect(`${origin}${nextPath}`);
}
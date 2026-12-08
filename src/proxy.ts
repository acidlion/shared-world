import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isEmailAllowed } from "@/lib/auth/allowlist";

const LOGIN_PATH = "/login";
const AUTH_API_PREFIX = "/api/auth";

/**
 * Crea una redirección preservando las cookies actualizadas por Supabase
 * (por ejemplo, limpieza de sesión tras signOut o rotación de tokens).
 */
function redirectWithCookies(
  url: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(url);

  for (const cookie of sourceResponse.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }

  return redirectResponse;
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // Permite el flujo interno de callback y signout sin interferir con el intercambio de tokens
  if (pathname.startsWith(AUTH_API_PREFIX)) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY en el entorno."
    );
  }

  let supabaseResponse = NextResponse.next({ request });

  // Cliente SSR enlazado a las cookies de la petición y respuesta actuales
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        supabaseResponse = NextResponse.next({ request });

        for (const { name, value, options } of cookiesToSet) {
          supabaseResponse.cookies.set(name, value, options);
        }
      },
    },
  });

  // Valida la sesión real contra Supabase Auth (no confiar solo en getSession)
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isLoginRoute = pathname === LOGIN_PATH;
  const isAuthorized = Boolean(user && isEmailAllowed(user.email));

  // Caso 1: existe una sesión activa, pero el correo no está en la lista blanca
  if (user && !isAuthorized) {
    await supabase.auth.signOut();

    if (!isLoginRoute) {
      const deniedUrl = new URL(LOGIN_PATH, request.url);
      deniedUrl.searchParams.set("error", "unauthorized");
      return redirectWithCookies(deniedUrl, supabaseResponse);
    }

    return supabaseResponse;
  }

  // Caso 2: usuario sin sesión intentando entrar a cualquier ruta protegida
  if (!user && !isLoginRoute) {
    const loginUrl = new URL(LOGIN_PATH, request.url);

    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }

    return redirectWithCookies(loginUrl, supabaseResponse);
  }

  // Caso 3: usuario autorizado entrando a /login -> redirigir al inicio
  if (isAuthorized && isLoginRoute) {
    const homeUrl = new URL("/", request.url);
    return redirectWithCookies(homeUrl, supabaseResponse);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    // Excluye archivos internos de Next.js, favicon y activos estáticos (incluyendo /flags/*.svg)
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
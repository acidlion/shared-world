import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";

/**
 * Cierra la sesión activa en Supabase, limpia las cookies de sesión y redirige a /login.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();

  const loginUrl = new URL("/login", request.url);
  // 303 See Other garantiza que el navegador siga la redirección con método GET
  return NextResponse.redirect(loginUrl, { status: 303 });
}
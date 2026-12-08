import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { isEmailAllowed } from "@/lib/auth/allowlist";

/**
 * Crea un cliente de Supabase ligado a las cookies HTTP de la petición actual.
 * Compatible con Next.js 15/16 donde cookies() es asíncrono.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY en el entorno."
    );
  }

  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // En Server Components de solo lectura Next.js impide mutar cookies.
          // El middleware (Paso 3.3) se encarga de refrescar la sesión en esos casos.
        }
      },
    },
  });
}

/**
 * Devuelve el usuario autenticado únicamente si su sesión es válida en Supabase
 * y su correo pertenece a la lista blanca ALLOWED_EMAILS.
 */
export async function getAuthorizedUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return null;
  }

  if (!isEmailAllowed(data.user.email)) {
    return null;
  }

  return data.user;
}
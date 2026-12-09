"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { createSupabaseBrowserClient } from "@/lib/auth/supabase-browser";

const WATCHED_TABLES = [
  "media_items",
  "media_reviews",
  "gastronomy_logs",
  "date_ideas",
  "users",
] as const;

const REFRESH_DEBOUNCE_MS = 450;

/**
 * Escucha eventos de Supabase Realtime (filtrados por RLS) y refresca los Server Components
 * para mantener sincronizados a ambos usuarios sin recargar el navegador.
 */
export function RealtimeSync() {
  const router = useRouter();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();

    const scheduleRefresh = () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }

      timerRef.current = setTimeout(() => {
        router.refresh();
        timerRef.current = null;
      }, REFRESH_DEBOUNCE_MS);
    };

    const channel = supabase.channel("shared-world-sync");

    for (const table of WATCHED_TABLES) {
      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
        },
        scheduleRefresh
      );
    }

    channel.subscribe();

    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      void supabase.removeChannel(channel);
    };
  }, [router]);

  return null;
}
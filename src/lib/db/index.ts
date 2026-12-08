import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";
import * as schema from "@/db/schema";

// Tipo exportado de la instancia de Drizzle con el esquema del proyecto registrado
export type Database = PostgresJsDatabase<typeof schema>;

// Contenedor global para preservar la conexión durante Hot Reload en desarrollo
const globalForDb = globalThis as unknown as {
  pgClient?: Sql;
  db?: Database;
};

/**
 * Devuelve la instancia singleton de Drizzle ORM conectada a Supabase (PostgreSQL).
 * Se inicializa de forma perezosa (lazy) para evitar fallos en tiempo de compilación.
 */
export function getDb(): Database {
  if (globalForDb.db) {
    return globalForDb.db;
  }

  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "Falta la variable de entorno DATABASE_URL. Verifícala en .env.local o en Vercel."
    );
  }

  // Configura postgres.js para operar con Supabase Transaction Pooler (PgBouncer)
  const client =
    globalForDb.pgClient ??
    postgres(connectionString, {
      prepare: false, // Obligatorio con Transaction Pooler (puerto 6543)
      max: process.env.NODE_ENV === "production" ? 1 : 5, // Ligero en serverless, fluido en local
      idle_timeout: 20, // Libera conexiones inactivas tras 20 segundos
      connect_timeout: 10, // Falla rápido ante problemas de red
    });

  const db = drizzle(client, { schema });

  globalForDb.pgClient = client;
  globalForDb.db = db;

  return db;
}

/**
 * Cierra explícitamente el pool de conexiones.
 * Útil para scripts CLI (check-connection y seed) para terminar el proceso limpiamente.
 */
export async function closeDb(): Promise<void> {
  if (globalForDb.pgClient) {
    await globalForDb.pgClient.end();
    globalForDb.pgClient = undefined;
    globalForDb.db = undefined;
  }
}
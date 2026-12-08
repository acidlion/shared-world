import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { closeDb, getDb } from "@/lib/db";

// Carga las variables de .env.local antes de abrir la conexión con getDb()
config({ path: ".env.local" });

async function main(): Promise<void> {
  const db = getDb();

  // Consulta mínima de diagnóstico para validar conectividad y reloj del servidor
  const result = await db.execute(
    sql`SELECT current_database() AS database_name, now() AS server_time`
  );

  console.log("Conexión exitosa a Supabase PostgreSQL:", result[0]);
}

main()
  .catch((error: unknown) => {
    console.error("Error al conectar con PostgreSQL:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Carga las variables locales (.env.local) para los comandos de drizzle-kit
config({ path: ".env.local" });

// Usa DIRECT_URL (Session Pooler / Direct) para migraciones; DATABASE_URL como respaldo
const databaseUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    "Falta definir DIRECT_URL o DATABASE_URL en .env.local para ejecutar Drizzle Kit."
  );
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl,
  },
  strict: true,
  verbose: true,
});
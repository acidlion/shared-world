import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { allowedEmails, countries } from "@/db/schema";
import { closeDb, getDb } from "@/lib/db";

// Carga las variables de entorno locales antes de abrir la conexión
config({ path: ".env.local" });

type NewCountry = typeof countries.$inferInsert;
type ContinentCode = NewCountry["continent"];

// Estructura mínima de cada registro en node_modules/world-countries/countries.json
interface RawWorldCountry {
  cca2?: string;
  ccn3?: string;
  region?: string;
  name?: {
    common?: string;
  };
  translations?: {
    spa?: {
      common?: string;
    };
  };
}

// Equivalencia entre la región de world-countries y nuestro enum continent_code
const REGION_TO_CONTINENT: Record<string, ContinentCode> = {
  Africa: "africa",
  Americas: "americas",
  Asia: "asia",
  Europe: "europe",
  Oceania: "oceania",
  Antarctic: "antarctica",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Lee y valida que ALLOWED_EMAILS contenga exactamente 2 correos válidos y distintos.
 */
function parseAllowedEmails(): [string, string] {
  const raw = process.env.ALLOWED_EMAILS ?? "";
  const normalized = raw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.length > 0);

  const uniqueEmails = Array.from(new Set(normalized));
  const [firstEmail, secondEmail] = uniqueEmails;

  if (uniqueEmails.length !== 2 || !firstEmail || !secondEmail) {
    throw new Error(
      "ALLOWED_EMAILS debe contener exactamente 2 correos distintos separados por coma en .env.local."
    );
  }

  if (!EMAIL_PATTERN.test(firstEmail) || !EMAIL_PATTERN.test(secondEmail)) {
    throw new Error(
      "Uno o ambos correos en ALLOWED_EMAILS no tienen un formato válido."
    );
  }

  return [firstEmail, secondEmail];
}

/**
 * Construye el catálogo normalizado de países verificando unicidad ISO y existencia de bandera SVG.
 */
function buildCountriesCatalog(): NewCountry[] {
  const rootDir = process.cwd();
  const sourcePath = path.join(
    rootDir,
    "node_modules",
    "world-countries",
    "countries.json"
  );
  const flagsDir = path.join(rootDir, "public", "flags");

  const rawCountries = JSON.parse(
    fs.readFileSync(sourcePath, "utf8")
  ) as RawWorldCountry[];

  const seenIsoCode = new Set<string>();
  const seenIsoNumeric = new Set<string>();
  const rows: NewCountry[] = [];

  for (const item of rawCountries) {
    const isoCode = item.cca2?.trim().toUpperCase() ?? "";
    const isoNumeric = item.ccn3?.trim() ?? "";
    const continent = item.region ? REGION_TO_CONTINENT[item.region] : undefined;

    if (isoCode.length !== 2 || isoNumeric.length !== 3 || !continent) {
      continue;
    }

    if (seenIsoCode.has(isoCode) || seenIsoNumeric.has(isoNumeric)) {
      continue;
    }

    // Garantiza que flag_path apunte a un SVG real dentro de public/flags/
    const flagFileName = `${isoCode.toLowerCase()}.svg`;
    if (!fs.existsSync(path.join(flagsDir, flagFileName))) {
      continue;
    }

    const spanishName =
      item.translations?.spa?.common?.trim() ||
      item.name?.common?.trim() ||
      isoCode;

    seenIsoCode.add(isoCode);
    seenIsoNumeric.add(isoNumeric);

    rows.push({
      isoCode,
      isoNumeric,
      nameEs: spanishName.slice(0, 100),
      continent,
      flagPath: `/flags/${flagFileName}`,
    });
  }

  // Orden alfabético en español para listas y selectores del mapa
  rows.sort((a, b) => a.nameEs.localeCompare(b.nameEs, "es"));
  return rows;
}

async function main(): Promise<void> {
  const db = getDb();
  const [email1, email2] = parseAllowedEmails();
  const countryRows = buildCountriesCatalog();

  if (countryRows.length === 0) {
    throw new Error(
      "No se encontraron países con bandera SVG. Ejecuta primero: npm run geo:prepare"
    );
  }

  // 1. Inserta o actualiza los 2 slots de la lista blanca (idempotente)
  await db
    .insert(allowedEmails)
    .values([
      { slot: 1, email: email1 },
      { slot: 2, email: email2 },
    ])
    .onConflictDoUpdate({
      target: allowedEmails.slot,
      set: {
        email: sql`excluded.email`,
      },
    });

  // 2. Inserta o actualiza el catálogo completo de países en una sola operación
  await db
    .insert(countries)
    .values(countryRows)
    .onConflictDoUpdate({
      target: countries.isoCode,
      set: {
        isoNumeric: sql`excluded.iso_numeric`,
        nameEs: sql`excluded.name_es`,
        continent: sql`excluded.continent`,
        flagPath: sql`excluded.flag_path`,
      },
    });

  console.log(`Lista blanca sincronizada: 2 correos autorizados (slots 1 y 2).`);
  console.log(`Catálogo de países sincronizado: ${countryRows.length} registros.`);
}

main()
  .catch((error: unknown) => {
    console.error("Error durante el seed de la base de datos:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
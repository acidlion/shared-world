import { asc, eq } from "drizzle-orm";
import { vCountryProgress } from "@/db/schema";
import { getDb, type Database } from "@/lib/db";
import type { CountryProgress } from "@/types";

export interface CountryRepository {
  findAllProgress(): Promise<CountryProgress[]>;
  findProgressByIso(isoCode: string): Promise<CountryProgress | null>;
}

/**
 * Convierte una fila cruda de la vista SQL v_country_progress al contrato de dominio.
 */
function mapCountryProgressRow(
  row: typeof vCountryProgress.$inferSelect
): CountryProgress {
  return {
    isoCode: row.isoCode.trim().toUpperCase(),
    isoNumeric: row.isoNumeric.trim(),
    nameEs: row.nameEs,
    continent: row.continent,
    flagPath: row.flagPath,
    visitCount: Number(row.visitCount),
    isUnlocked: Boolean(row.isUnlocked),
    avgRating: row.avgRating !== null ? Number(row.avgRating) : null,
    lastEatenAt: row.lastEatenAt,
  };
}

export function createCountryRepository(customDb?: Database): CountryRepository {
  const resolveDb = (): Database => customDb ?? getDb();

  return {
    async findAllProgress(): Promise<CountryProgress[]> {
      const db = resolveDb();
      const rows = await db
        .select()
        .from(vCountryProgress)
        .orderBy(asc(vCountryProgress.nameEs));

      return rows.map(mapCountryProgressRow);
    },

    async findProgressByIso(isoCode: string): Promise<CountryProgress | null> {
      const db = resolveDb();
      const normalizedIso = isoCode.trim().toUpperCase();

      const [row] = await db
        .select()
        .from(vCountryProgress)
        .where(eq(vCountryProgress.isoCode, normalizedIso))
        .limit(1);

      return row ? mapCountryProgressRow(row) : null;
    },
  };
}

export const countryRepo = createCountryRepository();
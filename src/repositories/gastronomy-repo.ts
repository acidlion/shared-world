import { desc, eq } from "drizzle-orm";
import { gastronomyLogs } from "@/db/schema";
import { getDb, type Database } from "@/lib/db";
import type { GastronomyLogRecord, GastronomyLogWithCreator } from "@/types";

export interface CreateGastronomyRepoInput {
  countryIso: string;
  dishName: string;
  venueName?: string | null;
  isHomemade: boolean;
  eatenAt: string;
  sharedRating?: number | null;
  notes?: string | null;
  createdBy: string;
}

export interface UpdateGastronomyRepoInput {
  dishName?: string;
  venueName?: string | null;
  isHomemade?: boolean;
  eatenAt?: string;
  sharedRating?: number | null;
  notes?: string | null;
}

export interface GastronomyRepository {
  findByCountryIso(countryIso: string): Promise<GastronomyLogWithCreator[]>;
  findById(id: string): Promise<GastronomyLogWithCreator | null>;
  create(input: CreateGastronomyRepoInput): Promise<GastronomyLogRecord>;
  update(
    id: string,
    input: UpdateGastronomyRepoInput
  ): Promise<GastronomyLogRecord | null>;
  delete(id: string): Promise<boolean>;
}

const CREATOR_SUMMARY_COLUMNS = {
  id: true,
  displayName: true,
  avatarUrl: true,
} as const;

export function createGastronomyRepository(
  customDb?: Database
): GastronomyRepository {
  const resolveDb = (): Database => customDb ?? getDb();

  return {
    async findByCountryIso(countryIso: string): Promise<GastronomyLogWithCreator[]> {
      const db = resolveDb();
      const normalizedIso = countryIso.trim().toUpperCase();

      return db.query.gastronomyLogs.findMany({
        where: eq(gastronomyLogs.countryIso, normalizedIso),
        orderBy: [desc(gastronomyLogs.eatenAt), desc(gastronomyLogs.createdAt)],
        with: {
          creator: {
            columns: CREATOR_SUMMARY_COLUMNS,
          },
        },
      });
    },

    async findById(id: string): Promise<GastronomyLogWithCreator | null> {
      const db = resolveDb();
      const log = await db.query.gastronomyLogs.findFirst({
        where: eq(gastronomyLogs.id, id),
        with: {
          creator: {
            columns: CREATOR_SUMMARY_COLUMNS,
          },
        },
      });

      return log ?? null;
    },

    async create(input: CreateGastronomyRepoInput): Promise<GastronomyLogRecord> {
      const db = resolveDb();
      const [created] = await db
        .insert(gastronomyLogs)
        .values({
          countryIso: input.countryIso.trim().toUpperCase(),
          dishName: input.dishName,
          venueName: input.venueName ?? null,
          isHomemade: input.isHomemade,
          eatenAt: input.eatenAt,
          sharedRating: input.sharedRating ?? null,
          notes: input.notes ?? null,
          createdBy: input.createdBy,
        })
        .returning();

      if (!created) {
        throw new Error("No se pudo registrar la experiencia gastronómica.");
      }

      return created;
    },

    async update(
      id: string,
      input: UpdateGastronomyRepoInput
    ): Promise<GastronomyLogRecord | null> {
      const db = resolveDb();
      const patch: Partial<typeof gastronomyLogs.$inferInsert> = {
        updatedAt: new Date(),
      };

      if (input.dishName !== undefined) patch.dishName = input.dishName;
      if (input.venueName !== undefined) patch.venueName = input.venueName;
      if (input.isHomemade !== undefined) patch.isHomemade = input.isHomemade;
      if (input.eatenAt !== undefined) patch.eatenAt = input.eatenAt;
      if (input.sharedRating !== undefined) patch.sharedRating = input.sharedRating;
      if (input.notes !== undefined) patch.notes = input.notes;

      const [updated] = await db
        .update(gastronomyLogs)
        .set(patch)
        .where(eq(gastronomyLogs.id, id))
        .returning();

      return updated ?? null;
    },

    async delete(id: string): Promise<boolean> {
      const db = resolveDb();
      const [deleted] = await db
        .delete(gastronomyLogs)
        .where(eq(gastronomyLogs.id, id))
        .returning({ id: gastronomyLogs.id });

      return Boolean(deleted);
    },
  };
}

export const gastronomyRepo = createGastronomyRepository();
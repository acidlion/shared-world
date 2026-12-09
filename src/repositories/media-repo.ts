import { and, asc, desc, eq, ilike, type SQL } from "drizzle-orm";
import { mediaItems, mediaReviews } from "@/db/schema";
import { getDb, type Database } from "@/lib/db";
import type { MediaFiltersInput } from "@/lib/validations";
import type {
  MediaCategory,
  MediaItemRecord,
  MediaItemWithDetails,
  MediaStatus,
} from "@/types";

export interface CreateMediaRepoInput {
  title: string;
  category: MediaCategory;
  proposedBy: string;
  externalUrl?: string | null;
  coverUrl?: string | null;
  notes?: string | null;
}

export interface UpdateMediaRepoInput {
  title?: string;
  category?: MediaCategory;
  status?: MediaStatus;
  externalUrl?: string | null;
  coverUrl?: string | null;
  notes?: string | null;
  completedAt?: Date | null;
}

export interface MediaRepository {
  findMany(filters?: MediaFiltersInput): Promise<MediaItemWithDetails[]>;
  findById(id: string): Promise<MediaItemWithDetails | null>;
  create(input: CreateMediaRepoInput): Promise<MediaItemRecord>;
  update(id: string, input: UpdateMediaRepoInput): Promise<MediaItemRecord | null>;
  delete(id: string): Promise<boolean>;
}

/**
 * Escapa comodines de PostgreSQL LIKE/ILIKE para búsquedas literales seguras.
 */
function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

const USER_SUMMARY_COLUMNS = {
  id: true,
  displayName: true,
  avatarUrl: true,
} as const;

export function createMediaRepository(customDb?: Database): MediaRepository {
  const resolveDb = (): Database => customDb ?? getDb();

  return {
    async findMany(filters: MediaFiltersInput = {}): Promise<MediaItemWithDetails[]> {
      const db = resolveDb();
      const conditions: SQL[] = [];

      if (filters.category) {
        conditions.push(eq(mediaItems.category, filters.category));
      }

      if (filters.status) {
        conditions.push(eq(mediaItems.status, filters.status));
      }

      if (filters.proposedBy) {
        conditions.push(eq(mediaItems.proposedBy, filters.proposedBy));
      }

      const trimmedSearch = filters.search?.trim();
      if (trimmedSearch) {
        conditions.push(
          ilike(mediaItems.title, `%${escapeLikePattern(trimmedSearch)}%`)
        );
      }

      return db.query.mediaItems.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        orderBy: [desc(mediaItems.createdAt)],
        with: {
          proposer: {
            columns: USER_SUMMARY_COLUMNS,
          },
          reviews: {
            orderBy: [asc(mediaReviews.createdAt)],
            with: {
              author: {
                columns: USER_SUMMARY_COLUMNS,
              },
            },
          },
        },
      });
    },

    async findById(id: string): Promise<MediaItemWithDetails | null> {
      const db = resolveDb();

      const item = await db.query.mediaItems.findFirst({
        where: eq(mediaItems.id, id),
        with: {
          proposer: {
            columns: USER_SUMMARY_COLUMNS,
          },
          reviews: {
            orderBy: [asc(mediaReviews.createdAt)],
            with: {
              author: {
                columns: USER_SUMMARY_COLUMNS,
              },
            },
          },
        },
      });

      return item ?? null;
    },

    async create(input: CreateMediaRepoInput): Promise<MediaItemRecord> {
      const db = resolveDb();
      const [created] = await db
        .insert(mediaItems)
        .values({
          title: input.title,
          category: input.category,
          status: "pending",
          proposedBy: input.proposedBy,
          externalUrl: input.externalUrl ?? null,
          coverUrl: input.coverUrl ?? null,
          notes: input.notes ?? null,
          completedAt: null,
        })
        .returning();

      if (!created) {
        throw new Error("No se pudo crear el elemento multimedia.");
      }

      return created;
    },

    async update(
      id: string,
      input: UpdateMediaRepoInput
    ): Promise<MediaItemRecord | null> {
      const db = resolveDb();
      const patch: Partial<typeof mediaItems.$inferInsert> = {
        updatedAt: new Date(),
      };

      if (input.title !== undefined) patch.title = input.title;
      if (input.category !== undefined) patch.category = input.category;
      if (input.status !== undefined) patch.status = input.status;
      if (input.externalUrl !== undefined) patch.externalUrl = input.externalUrl;
      if (input.coverUrl !== undefined) patch.coverUrl = input.coverUrl;
      if (input.notes !== undefined) patch.notes = input.notes;
      if (input.completedAt !== undefined) patch.completedAt = input.completedAt;

      const [updated] = await db
        .update(mediaItems)
        .set(patch)
        .where(eq(mediaItems.id, id))
        .returning();

      return updated ?? null;
    },

    async delete(id: string): Promise<boolean> {
      const db = resolveDb();
      const [deleted] = await db
        .delete(mediaItems)
        .where(eq(mediaItems.id, id))
        .returning({ id: mediaItems.id });

      return Boolean(deleted);
    },
  };
}

export const mediaRepo = createMediaRepository();
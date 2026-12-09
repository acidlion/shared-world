import { and, asc, desc, eq, ilike, or } from "drizzle-orm";
import { dateIdeas } from "@/db/schema";
import { getDb, type Database } from "@/lib/db";
import type {
  DateIdeaRecord,
  DateIdeaWithCreator,
  DateStatus,
} from "@/types";

export interface DateFindFilters {
  status?: DateStatus;
  search?: string;
}

export interface CreateDateRepoInput {
  title: string;
  location: string;
  description?: string | null;
  status: DateStatus;
  completedOn?: string | null;
  createdBy: string;
}

export interface UpdateDateRepoInput {
  title?: string;
  location?: string;
  description?: string | null;
  status?: DateStatus;
  completedOn?: string | null;
}

export interface DateRepository {
  findMany(filters?: DateFindFilters): Promise<DateIdeaWithCreator[]>;
  findById(id: string): Promise<DateIdeaWithCreator | null>;
  create(input: CreateDateRepoInput): Promise<DateIdeaRecord>;
  update(
    id: string,
    input: UpdateDateRepoInput
  ): Promise<DateIdeaRecord | null>;
  delete(id: string): Promise<boolean>;
}

const CREATOR_SUMMARY_COLUMNS = {
  id: true,
  displayName: true,
  avatarUrl: true,
} as const;

export function createDateRepository(customDb?: Database): DateRepository {
  const resolveDb = (): Database => customDb ?? getDb();

  return {
    async findMany(
      filters: DateFindFilters = {}
    ): Promise<DateIdeaWithCreator[]> {
      const db = resolveDb();
      const conditions = [];

      if (filters.status) {
        conditions.push(eq(dateIdeas.status, filters.status));
      }

      if (filters.search) {
        const pattern = `%${filters.search}%`;
        conditions.push(
          or(
            ilike(dateIdeas.title, pattern),
            ilike(dateIdeas.location, pattern),
            ilike(dateIdeas.description, pattern)
          )
        );
      }

      return db.query.dateIdeas.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        orderBy: [
          asc(dateIdeas.status),
          desc(dateIdeas.completedOn),
          desc(dateIdeas.createdAt),
        ],
        with: {
          creator: {
            columns: CREATOR_SUMMARY_COLUMNS,
          },
        },
      });
    },

    async findById(id: string): Promise<DateIdeaWithCreator | null> {
      const db = resolveDb();
      const record = await db.query.dateIdeas.findFirst({
        where: eq(dateIdeas.id, id),
        with: {
          creator: {
            columns: CREATOR_SUMMARY_COLUMNS,
          },
        },
      });

      return record ?? null;
    },

    async create(input: CreateDateRepoInput): Promise<DateIdeaRecord> {
      const db = resolveDb();
      const [created] = await db
        .insert(dateIdeas)
        .values({
          title: input.title,
          location: input.location,
          description: input.description ?? null,
          status: input.status,
          completedOn: input.completedOn ?? null,
          createdBy: input.createdBy,
        })
        .returning();

      if (!created) {
        throw new Error("No se pudo registrar la idea de cita.");
      }

      return created;
    },

    async update(
      id: string,
      input: UpdateDateRepoInput
    ): Promise<DateIdeaRecord | null> {
      const db = resolveDb();
      const patch: Partial<typeof dateIdeas.$inferInsert> = {
        updatedAt: new Date(),
      };

      if (input.title !== undefined) patch.title = input.title;
      if (input.location !== undefined) patch.location = input.location;
      if (input.description !== undefined) patch.description = input.description;
      if (input.status !== undefined) patch.status = input.status;
      if (input.completedOn !== undefined) patch.completedOn = input.completedOn;

      const [updated] = await db
        .update(dateIdeas)
        .set(patch)
        .where(eq(dateIdeas.id, id))
        .returning();

      return updated ?? null;
    },

    async delete(id: string): Promise<boolean> {
      const db = resolveDb();
      const [deleted] = await db
        .delete(dateIdeas)
        .where(eq(dateIdeas.id, id))
        .returning({ id: dateIdeas.id });

      return Boolean(deleted);
    },
  };
}

export const dateRepo = createDateRepository();
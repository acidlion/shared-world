import { asc, eq } from "drizzle-orm";
import { users } from "@/db/schema";
import { getDb, type Database } from "@/lib/db";
import type { UserProfile, UserSummary } from "@/types";

export interface UserRepository {
  findAll(): Promise<UserSummary[]>;
  findById(id: string): Promise<UserProfile | null>;
  updateDisplayName(id: string, displayName: string): Promise<UserProfile | null>;
}

export function createUserRepository(customDb?: Database): UserRepository {
  const resolveDb = (): Database => customDb ?? getDb();

  return {
    async findAll(): Promise<UserSummary[]> {
      const db = resolveDb();

      return db
        .select({
          id: users.id,
          displayName: users.displayName,
          avatarUrl: users.avatarUrl,
        })
        .from(users)
        .orderBy(asc(users.displayName));
    },

    async findById(id: string): Promise<UserProfile | null> {
      const db = resolveDb();
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, id))
        .limit(1);

      return user ?? null;
    },

    async updateDisplayName(
      id: string,
      displayName: string
    ): Promise<UserProfile | null> {
      const db = resolveDb();
      const [updated] = await db
        .update(users)
        .set({ displayName })
        .where(eq(users.id, id))
        .returning();

      return updated ?? null;
    },
  };
}

export const userRepo = createUserRepository();
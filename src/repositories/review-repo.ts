import { and, asc, eq } from "drizzle-orm";
import { mediaReviews } from "@/db/schema";
import { getDb, type Database } from "@/lib/db";
import type { MediaReviewRecord, MediaReviewWithAuthor } from "@/types";

export interface UpsertReviewRepoInput {
  mediaItemId: string;
  userId: string;
  rating: number;
  comment?: string | null;
}

export interface ReviewRepository {
  findByMediaItemId(mediaItemId: string): Promise<MediaReviewWithAuthor[]>;
  findByMediaItemAndUser(
    mediaItemId: string,
    userId: string
  ): Promise<MediaReviewRecord | null>;
  upsert(input: UpsertReviewRepoInput): Promise<MediaReviewRecord>;
  deleteByMediaItemAndUser(mediaItemId: string, userId: string): Promise<boolean>;
}

export function createReviewRepository(customDb?: Database): ReviewRepository {
  const resolveDb = (): Database => customDb ?? getDb();

  return {
    async findByMediaItemId(mediaItemId: string): Promise<MediaReviewWithAuthor[]> {
      const db = resolveDb();

      return db.query.mediaReviews.findMany({
        where: eq(mediaReviews.mediaItemId, mediaItemId),
        orderBy: [asc(mediaReviews.createdAt)],
        with: {
          author: {
            columns: {
              id: true,
              displayName: true,
              avatarUrl: true,
            },
          },
        },
      });
    },

    async findByMediaItemAndUser(
      mediaItemId: string,
      userId: string
    ): Promise<MediaReviewRecord | null> {
      const db = resolveDb();
      const [review] = await db
        .select()
        .from(mediaReviews)
        .where(
          and(
            eq(mediaReviews.mediaItemId, mediaItemId),
            eq(mediaReviews.userId, userId)
          )
        )
        .limit(1);

      return review ?? null;
    },

    async upsert(input: UpsertReviewRepoInput): Promise<MediaReviewRecord> {
      const db = resolveDb();
      const now = new Date();

      const [saved] = await db
        .insert(mediaReviews)
        .values({
          mediaItemId: input.mediaItemId,
          userId: input.userId,
          rating: input.rating,
          comment: input.comment ?? null,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [mediaReviews.mediaItemId, mediaReviews.userId],
          set: {
            rating: input.rating,
            comment: input.comment ?? null,
            updatedAt: now,
          },
        })
        .returning();

      if (!saved) {
        throw new Error("No se pudo guardar la reseña del elemento.");
      }

      return saved;
    },

    async deleteByMediaItemAndUser(
      mediaItemId: string,
      userId: string
    ): Promise<boolean> {
      const db = resolveDb();
      const [deleted] = await db
        .delete(mediaReviews)
        .where(
          and(
            eq(mediaReviews.mediaItemId, mediaItemId),
            eq(mediaReviews.userId, userId)
          )
        )
        .returning({ id: mediaReviews.id });

      return Boolean(deleted);
    },
  };
}

export const reviewRepo = createReviewRepository();
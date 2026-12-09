import type { z } from "zod";
import {
  createMediaItemSchema,
  formatZodFieldErrors,
  mediaFiltersSchema,
  updateMediaItemSchema,
  updateMediaStatusSchema,
  upsertMediaReviewSchema,
  uuidSchema,
} from "@/lib/validations";
import {
  mediaRepo,
  reviewRepo,
  type MediaRepository,
  type ReviewRepository,
  type UpdateMediaRepoInput,
} from "@/repositories";
import type {
  MediaItemRecord,
  MediaItemWithDetails,
  MediaReviewRecord,
  MediaStatus,
} from "@/types";
import { DomainError } from "./errors";

export type CreateMediaServiceInput = z.input<typeof createMediaItemSchema>;
export type UpdateMediaServiceInput = z.input<typeof updateMediaItemSchema>;
export type UpdateMediaStatusServiceInput = z.input<typeof updateMediaStatusSchema>;
export type MediaFiltersServiceInput = z.input<typeof mediaFiltersSchema>;
export type UpsertMediaReviewServiceInput = z.input<typeof upsertMediaReviewSchema>;

export interface MediaServiceDependencies {
  mediaRepository?: MediaRepository;
  reviewRepository?: ReviewRepository;
  now?: () => Date;
  random?: () => number;
}

/**
 * Mantiene la coherencia exigida por chk_completed_timestamp:
 * - Si el estado destino es 'completed', conserva la fecha previa o asigna now().
 * - Si el estado destino es distinto de 'completed', limpia completedAt a null.
 */
function resolveCompletedAt(
  currentCompletedAt: Date | null,
  nextStatus: MediaStatus,
  now: () => Date
): Date | null {
  if (nextStatus === "completed") {
    return currentCompletedAt ?? now();
  }

  return null;
}

function parseUuidOrThrow(value: string, label: string): string {
  const parsed = uuidSchema.safeParse(value);

  if (!parsed.success) {
    throw new DomainError(
      "VALIDATION_ERROR",
      `El identificador de ${label} no es válido.`,
      formatZodFieldErrors(parsed.error)
    );
  }

  return parsed.data;
}

export function createMediaService(deps: MediaServiceDependencies = {}) {
  const mediaRepository = deps.mediaRepository ?? mediaRepo;
  const reviewRepository = deps.reviewRepository ?? reviewRepo;
  const now = deps.now ?? (() => new Date());
  const random = deps.random ?? Math.random;

  return {
    async listMedia(
      filters: MediaFiltersServiceInput = {}
    ): Promise<MediaItemWithDetails[]> {
      const parsed = mediaFiltersSchema.safeParse(filters);

      if (!parsed.success) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "Los filtros de búsqueda no son válidos.",
          formatZodFieldErrors(parsed.error)
        );
      }

      return mediaRepository.findMany(parsed.data);
    },

    async getMediaById(id: string): Promise<MediaItemWithDetails> {
      const validId = parseUuidOrThrow(id, "contenido");
      const item = await mediaRepository.findById(validId);

      if (!item) {
        throw new DomainError("NOT_FOUND", "El elemento multimedia no existe.");
      }

      return item;
    },

    async createMedia(
      input: CreateMediaServiceInput,
      userId: string
    ): Promise<MediaItemRecord> {
      const validUserId = parseUuidOrThrow(userId, "usuario");
      const parsed = createMediaItemSchema.safeParse(input);

      if (!parsed.success) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "Los datos del elemento multimedia no son válidos.",
          formatZodFieldErrors(parsed.error)
        );
      }

      return mediaRepository.create({
        title: parsed.data.title,
        category: parsed.data.category,
        proposedBy: validUserId,
        externalUrl: parsed.data.externalUrl ?? null,
        coverUrl: parsed.data.coverUrl ?? null,
        notes: parsed.data.notes ?? null,
      });
    },

    async updateMedia(input: UpdateMediaServiceInput): Promise<MediaItemRecord> {
      const parsed = updateMediaItemSchema.safeParse(input);

      if (!parsed.success) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "Los datos de actualización no son válidos.",
          formatZodFieldErrors(parsed.error)
        );
      }

      const { id, title, category, status, externalUrl, coverUrl, notes } =
        parsed.data;

      const existing = await mediaRepository.findById(id);
      if (!existing) {
        throw new DomainError("NOT_FOUND", "El elemento multimedia no existe.");
      }

      const patch: UpdateMediaRepoInput = {};

      if (title !== undefined) patch.title = title;
      if (category !== undefined) patch.category = category;
      if (externalUrl !== undefined) patch.externalUrl = externalUrl;
      if (coverUrl !== undefined) patch.coverUrl = coverUrl;
      if (notes !== undefined) patch.notes = notes;

      if (status !== undefined) {
        patch.status = status;
        patch.completedAt = resolveCompletedAt(
          existing.completedAt,
          status,
          now
        );
      }

      const updated = await mediaRepository.update(id, patch);
      if (!updated) {
        throw new DomainError("NOT_FOUND", "El elemento multimedia no existe.");
      }

      return updated;
    },

    async updateMediaStatus(
      input: UpdateMediaStatusServiceInput
    ): Promise<MediaItemRecord> {
      const parsed = updateMediaStatusSchema.safeParse(input);

      if (!parsed.success) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "El cambio de estado no es válido.",
          formatZodFieldErrors(parsed.error)
        );
      }

      const existing = await mediaRepository.findById(parsed.data.id);
      if (!existing) {
        throw new DomainError("NOT_FOUND", "El elemento multimedia no existe.");
      }

      const updated = await mediaRepository.update(parsed.data.id, {
        status: parsed.data.status,
        completedAt: resolveCompletedAt(
          existing.completedAt,
          parsed.data.status,
          now
        ),
      });

      if (!updated) {
        throw new DomainError("NOT_FOUND", "El elemento multimedia no existe.");
      }

      return updated;
    },

    async deleteMedia(id: string): Promise<void> {
      const validId = parseUuidOrThrow(id, "contenido");
      const deleted = await mediaRepository.delete(validId);

      if (!deleted) {
        throw new DomainError("NOT_FOUND", "El elemento multimedia no existe.");
      }
    },

    async upsertReview(
      input: UpsertMediaReviewServiceInput,
      userId: string
    ): Promise<MediaReviewRecord> {
      const validUserId = parseUuidOrThrow(userId, "usuario");
      const parsed = upsertMediaReviewSchema.safeParse(input);

      if (!parsed.success) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "La calificación o reseña no es válida.",
          formatZodFieldErrors(parsed.error)
        );
      }

      const existingItem = await mediaRepository.findById(
        parsed.data.mediaItemId
      );
      if (!existingItem) {
        throw new DomainError("NOT_FOUND", "El elemento multimedia no existe.");
      }

      return reviewRepository.upsert({
        mediaItemId: parsed.data.mediaItemId,
        userId: validUserId,
        rating: parsed.data.rating,
        comment: parsed.data.comment ?? null,
      });
    },

    async deleteMyReview(mediaItemId: string, userId: string): Promise<void> {
      const validMediaId = parseUuidOrThrow(mediaItemId, "contenido");
      const validUserId = parseUuidOrThrow(userId, "usuario");

      const deleted = await reviewRepository.deleteByMediaItemAndUser(
        validMediaId,
        validUserId
      );

      if (!deleted) {
        throw new DomainError(
          "NOT_FOUND",
          "No tienes una reseña registrada en este elemento."
        );
      }
    },

    /**
     * Selecciona aleatoriamente un ítem en estado 'pending' respetando los filtros activos (RF-04).
     */
    async pickRandomPendingMedia(
      filters: Omit<MediaFiltersServiceInput, "status"> = {}
    ): Promise<MediaItemWithDetails | null> {
      const parsed = mediaFiltersSchema.safeParse({
        ...filters,
        status: "pending",
      });

      if (!parsed.success) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "Los filtros para la selección aleatoria no son válidos.",
          formatZodFieldErrors(parsed.error)
        );
      }

      const candidates = await mediaRepository.findMany(parsed.data);

      if (candidates.length === 0) {
        return null;
      }

      const rawIndex = Math.floor(random() * candidates.length);
      const safeIndex = Math.min(candidates.length - 1, Math.max(0, rawIndex));

      return candidates[safeIndex] ?? null;
    },
  };
}

export const mediaService = createMediaService();
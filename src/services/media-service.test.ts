import { describe, expect, it, vi } from "vitest";
import type { MediaRepository, ReviewRepository } from "@/repositories";
import type { MediaItemRecord, MediaItemWithDetails, MediaReviewRecord } from "@/types";
import { DomainError } from "./errors";
import { createMediaService } from "./media-service";

const USER_A = "11111111-1111-4111-8111-111111111111";
const ITEM_1 = "22222222-2222-4222-8222-222222222222";
const ITEM_2 = "33333333-3333-4333-8333-333333333333";
const REVIEW_1 = "44444444-4444-4444-8444-444444444444";

const FIXED_DATE = new Date("2026-12-08T18:00:00.000Z");

function buildMediaItem(
  overrides: Partial<MediaItemWithDetails> = {}
): MediaItemWithDetails {
  return {
    id: ITEM_1,
    title: "Spirited Away",
    category: "movie",
    status: "pending",
    proposedBy: USER_A,
    externalUrl: null,
    coverUrl: null,
    notes: null,
    completedAt: null,
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    proposer: {
      id: USER_A,
      displayName: "Bruno",
      avatarUrl: null,
    },
    reviews: [],
    ...overrides,
  };
}

function createMockRepos() {
  const mediaRepository: MediaRepository = {
    findMany: vi.fn<MediaRepository["findMany"]>().mockResolvedValue([]),
    findById: vi.fn<MediaRepository["findById"]>().mockResolvedValue(null),
    create: vi.fn<MediaRepository["create"]>(),
    update: vi.fn<MediaRepository["update"]>(),
    delete: vi.fn<MediaRepository["delete"]>().mockResolvedValue(true),
  };

  const reviewRepository: ReviewRepository = {
    findByMediaItemId: vi.fn<ReviewRepository["findByMediaItemId"]>().mockResolvedValue([]),
    findByMediaItemAndUser: vi
      .fn<ReviewRepository["findByMediaItemAndUser"]>()
      .mockResolvedValue(null),
    upsert: vi.fn<ReviewRepository["upsert"]>(),
    deleteByMediaItemAndUser: vi
      .fn<ReviewRepository["deleteByMediaItemAndUser"]>()
      .mockResolvedValue(true),
  };

  return { mediaRepository, reviewRepository };
}

describe("mediaService", () => {
  it("asigna completedAt automáticamente al marcar un elemento como completed", async () => {
    const { mediaRepository, reviewRepository } = createMockRepos();
    const pendingItem = buildMediaItem({ status: "pending", completedAt: null });

    vi.mocked(mediaRepository.findById).mockResolvedValue(pendingItem);
    vi.mocked(mediaRepository.update).mockImplementation(async (_id, patch) => ({
      ...pendingItem,
      ...patch,
    }) as MediaItemRecord);

    const service = createMediaService({
      mediaRepository,
      reviewRepository,
      now: () => FIXED_DATE,
    });

    const updated = await service.updateMediaStatus({
      id: ITEM_1,
      status: "completed",
    });

    expect(mediaRepository.update).toHaveBeenCalledWith(ITEM_1, {
      status: "completed",
      completedAt: FIXED_DATE,
    });
    expect(updated.completedAt).toEqual(FIXED_DATE);
  });

  it("limpia completedAt a null al revertir un elemento de completed a pending", async () => {
    const { mediaRepository, reviewRepository } = createMockRepos();
    const completedItem = buildMediaItem({
      status: "completed",
      completedAt: FIXED_DATE,
    });

    vi.mocked(mediaRepository.findById).mockResolvedValue(completedItem);
    vi.mocked(mediaRepository.update).mockImplementation(async (_id, patch) => ({
      ...completedItem,
      ...patch,
    }) as MediaItemRecord);

    const service = createMediaService({
      mediaRepository,
      reviewRepository,
      now: () => new Date("2026-12-09T00:00:00.000Z"),
    });

    const updated = await service.updateMediaStatus({
      id: ITEM_1,
      status: "pending",
    });

    expect(mediaRepository.update).toHaveBeenCalledWith(ITEM_1, {
      status: "pending",
      completedAt: null,
    });
    expect(updated.completedAt).toBeNull();
  });

  it("conserva la fecha completedAt original si se actualiza otro campo en un ítem ya completado", async () => {
    const { mediaRepository, reviewRepository } = createMockRepos();
    const originalDate = new Date("2026-10-01T12:00:00.000Z");
    const completedItem = buildMediaItem({
      status: "completed",
      completedAt: originalDate,
    });

    vi.mocked(mediaRepository.findById).mockResolvedValue(completedItem);
    vi.mocked(mediaRepository.update).mockImplementation(async (_id, patch) => ({
      ...completedItem,
      ...patch,
    }) as MediaItemRecord);

    const service = createMediaService({
      mediaRepository,
      reviewRepository,
      now: () => FIXED_DATE,
    });

    await service.updateMedia({
      id: ITEM_1,
      status: "completed",
      notes: "La volveríamos a ver",
    });

    expect(mediaRepository.update).toHaveBeenCalledWith(ITEM_1, {
      status: "completed",
      notes: "La volveríamos a ver",
      completedAt: originalDate,
    });
  });

  it("incluye pending e in_progress en pickRandomPendingMedia, excluye completed y selecciona de forma determinista", async () => {
    const { mediaRepository, reviewRepository } = createMockRepos();
    const first = buildMediaItem({ id: ITEM_1, title: "Película A" });
    const second = buildMediaItem({ id: ITEM_2, title: "Película B" });

    vi.mocked(mediaRepository.findMany).mockResolvedValue([first, second]);

    const service = createMediaService({
      mediaRepository,
      reviewRepository,
      random: () => 0.75, // floor(0.75 * 2) = 1 -> second
    });

    const picked = await service.pickRandomPendingMedia({ category: "movie" });

    expect(mediaRepository.findMany).toHaveBeenCalledWith({
      category: "movie",
      status: undefined,
    });
    expect(picked?.status).not.toBe("completed");
    expect(picked?.id).toBe(ITEM_2);
  });

  it("devuelve null en pickRandomPendingMedia cuando no hay elementos pendientes", async () => {
    const { mediaRepository, reviewRepository } = createMockRepos();
    vi.mocked(mediaRepository.findMany).mockResolvedValue([]);

    const service = createMediaService({ mediaRepository, reviewRepository });
    const picked = await service.pickRandomPendingMedia();

    expect(picked).toBeNull();
  });

  it("registra una reseña asociada exclusivamente al usuario autenticado", async () => {
    const { mediaRepository, reviewRepository } = createMockRepos();
    vi.mocked(mediaRepository.findById).mockResolvedValue(buildMediaItem());
    const savedReview: MediaReviewRecord = {
      id: REVIEW_1,
      mediaItemId: ITEM_1,
      userId: USER_A,
      rating: 5,
      comment: "Obra maestra",
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    vi.mocked(reviewRepository.upsert).mockResolvedValue(savedReview);

    const service = createMediaService({ mediaRepository, reviewRepository });
    const result = await service.upsertReview(
      { mediaItemId: ITEM_1, rating: 5, comment: "Obra maestra" },
      USER_A
    );

    expect(reviewRepository.upsert).toHaveBeenCalledWith({
      mediaItemId: ITEM_1,
      userId: USER_A,
      rating: 5,
      comment: "Obra maestra",
    });
    expect(result.rating).toBe(5);
  });

  it("lanza DomainError NOT_FOUND al intentar reseñar un ítem inexistente", async () => {
    const { mediaRepository, reviewRepository } = createMockRepos();
    vi.mocked(mediaRepository.findById).mockResolvedValue(null);

    const service = createMediaService({ mediaRepository, reviewRepository });

    await expect(
      service.upsertReview({ mediaItemId: ITEM_1, rating: 4 }, USER_A)
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    } satisfies Partial<DomainError>);
  });
});
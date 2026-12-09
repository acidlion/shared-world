import { describe, expect, it } from "vitest";
import type { CountryProgress, MediaItemWithDetails } from "@/types";
import { computeDashboardStats } from "./stats-service";

const USER_A = "11111111-1111-4111-8111-111111111111";
const FIXED_DATE = new Date("2026-12-08T18:00:00.000Z");

function makeMedia(
  id: string,
  category: MediaItemWithDetails["category"],
  status: MediaItemWithDetails["status"]
): MediaItemWithDetails {
  return {
    id,
    title: `Item ${id}`,
    category,
    status,
    proposedBy: USER_A,
    externalUrl: null,
    coverUrl: null,
    notes: null,
    completedAt: status === "completed" ? FIXED_DATE : null,
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    proposer: { id: USER_A, displayName: "Bruno", avatarUrl: null },
    reviews: [],
  };
}

describe("computeDashboardStats", () => {
  it("calcula porcentajes globales, por continente y desglose multimedia", () => {
    const countries: CountryProgress[] = [
      {
        isoCode: "MX",
        isoNumeric: "484",
        nameEs: "México",
        continent: "americas",
        flagPath: "/flags/mx.svg",
        visitCount: 3,
        isUnlocked: true,
        avgRating: 4.67,
        lastEatenAt: "2026-12-01",
      },
      {
        isoCode: "PE",
        isoNumeric: "604",
        nameEs: "Perú",
        continent: "americas",
        flagPath: "/flags/pe.svg",
        visitCount: 0,
        isUnlocked: false,
        avgRating: null,
        lastEatenAt: null,
      },
      {
        isoCode: "JP",
        isoNumeric: "392",
        nameEs: "Japón",
        continent: "asia",
        flagPath: "/flags/jp.svg",
        visitCount: 2,
        isUnlocked: true,
        avgRating: 5,
        lastEatenAt: "2026-11-20",
      },
    ];

    const media: MediaItemWithDetails[] = [
      makeMedia("1", "movie", "pending"),
      makeMedia("2", "movie", "completed"),
      makeMedia("3", "series", "in_progress"),
      makeMedia("4", "book", "completed"),
    ];

    const stats = computeDashboardStats(countries, media);

    expect(stats.countries.total).toBe(3);
    expect(stats.countries.unlocked).toBe(2);
    expect(stats.countries.completionPercent).toBe(66.67);
    expect(stats.countries.totalLogs).toBe(5);

    const americas = stats.countries.byContinent.find(
      (entry) => entry.continent === "americas"
    );
    const asia = stats.countries.byContinent.find(
      (entry) => entry.continent === "asia"
    );

    expect(americas).toEqual({
      continent: "americas",
      totalCountries: 2,
      unlockedCountries: 1,
      completionPercent: 50,
    });
    expect(asia).toEqual({
      continent: "asia",
      totalCountries: 1,
      unlockedCountries: 1,
      completionPercent: 100,
    });

    expect(stats.media.total).toBe(4);
    expect(stats.media.pending).toBe(1);
    expect(stats.media.inProgress).toBe(1);
    expect(stats.media.completed).toBe(2);

    const movies = stats.media.byCategory.find(
      (entry) => entry.category === "movie"
    );
    expect(movies).toEqual({
      category: "movie",
      total: 2,
      pending: 1,
      inProgress: 0,
      completed: 1,
    });
  });

  it("maneja colecciones vacías devolviendo ceros sin NaN", () => {
    const stats = computeDashboardStats([], []);

    expect(stats.countries.total).toBe(0);
    expect(stats.countries.completionPercent).toBe(0);
    expect(stats.media.total).toBe(0);
    expect(stats.countries.byContinent).toHaveLength(6);
    expect(stats.media.byCategory).toHaveLength(6);
  });
});
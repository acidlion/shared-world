import {
  countryRepo,
  mediaRepo,
  type CountryRepository,
  type MediaRepository,
} from "@/repositories";
import {
  CONTINENT_CODES,
  MEDIA_CATEGORIES,
  type ContinentProgressStats,
  type CountryProgress,
  type DashboardStats,
  type MediaCategoryStats,
  type MediaItemWithDetails,
} from "@/types";

export interface StatsServiceDependencies {
  countryRepository?: CountryRepository;
  mediaRepository?: MediaRepository;
}

function calculatePercent(part: number, total: number): number {
  if (total === 0) {
    return 0;
  }

  return Math.round((part / total) * 10000) / 100;
}

/**
 * Función pura de agregación para el dashboard (RF-08).
 * Facilita reutilización tanto en servidor como en pruebas unitarias sin I/O.
 */
export function computeDashboardStats(
  countries: CountryProgress[],
  media: MediaItemWithDetails[]
): DashboardStats {
  const totalCountries = countries.length;
  let unlockedCountries = 0;
  let totalLogs = 0;

  const continentCounters = new Map<
    ContinentProgressStats["continent"],
    { total: number; unlocked: number }
  >(CONTINENT_CODES.map((code) => [code, { total: 0, unlocked: 0 }]));

  for (const country of countries) {
    totalLogs += country.visitCount;

    const bucket = continentCounters.get(country.continent);
    if (bucket) {
      bucket.total += 1;
      if (country.isUnlocked) {
        bucket.unlocked += 1;
      }
    }

    if (country.isUnlocked) {
      unlockedCountries += 1;
    }
  }

  const byContinent: ContinentProgressStats[] = CONTINENT_CODES.map((continent) => {
    const bucket = continentCounters.get(continent) ?? { total: 0, unlocked: 0 };

    return {
      continent,
      totalCountries: bucket.total,
      unlockedCountries: bucket.unlocked,
      completionPercent: calculatePercent(bucket.unlocked, bucket.total),
    };
  });

  const categoryCounters = new Map<
    MediaCategoryStats["category"],
    { total: number; pending: number; inProgress: number; completed: number }
  >(
    MEDIA_CATEGORIES.map((category) => [
      category,
      { total: 0, pending: 0, inProgress: 0, completed: 0 },
    ])
  );

  let pendingMedia = 0;
  let inProgressMedia = 0;
  let completedMedia = 0;

  for (const item of media) {
    const bucket = categoryCounters.get(item.category);
    if (bucket) {
      bucket.total += 1;
    }

    switch (item.status) {
      case "pending":
        pendingMedia += 1;
        if (bucket) bucket.pending += 1;
        break;
      case "in_progress":
        inProgressMedia += 1;
        if (bucket) bucket.inProgress += 1;
        break;
      case "completed":
        completedMedia += 1;
        if (bucket) bucket.completed += 1;
        break;
    }
  }

  const byCategory: MediaCategoryStats[] = MEDIA_CATEGORIES.map((category) => {
    const bucket = categoryCounters.get(category) ?? {
      total: 0,
      pending: 0,
      inProgress: 0,
      completed: 0,
    };

    return {
      category,
      total: bucket.total,
      pending: bucket.pending,
      inProgress: bucket.inProgress,
      completed: bucket.completed,
    };
  });

  return {
    countries: {
      total: totalCountries,
      unlocked: unlockedCountries,
      completionPercent: calculatePercent(unlockedCountries, totalCountries),
      totalLogs,
      byContinent,
    },
    media: {
      total: media.length,
      pending: pendingMedia,
      inProgress: inProgressMedia,
      completed: completedMedia,
      byCategory,
    },
  };
}

export function createStatsService(deps: StatsServiceDependencies = {}) {
  const countryRepository = deps.countryRepository ?? countryRepo;
  const mediaRepository = deps.mediaRepository ?? mediaRepo;

  return {
    async getDashboardStats(): Promise<DashboardStats> {
      const [countries, media] = await Promise.all([
        countryRepository.findAllProgress(),
        mediaRepository.findMany(),
      ]);

      return computeDashboardStats(countries, media);
    },
  };
}

export const statsService = createStatsService();
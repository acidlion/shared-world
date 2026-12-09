import type {
  countries,
  dateIdeas,
  gastronomyLogs,
  mediaItems,
  mediaReviews,
  users,
} from "@/db/schema";

// ============================================================
// 1. CONSTANTES Y ENUMS DE DOMINIO
// ============================================================

export const MEDIA_CATEGORIES = [
  "movie",
  "series",
  "book",
  "music",
  "game",
  "other",
] as const;
export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];

export const MEDIA_STATUSES = [
  "pending",
  "in_progress",
  "completed",
] as const;
export type MediaStatus = (typeof MEDIA_STATUSES)[number];

export const CONTINENT_CODES = [
  "africa",
  "americas",
  "asia",
  "europe",
  "oceania",
  "antarctica",
] as const;
export type ContinentCode = (typeof CONTINENT_CODES)[number];

export const MEDIA_CATEGORY_LABELS: Record<MediaCategory, string> = {
  movie: "Película",
  series: "Serie",
  book: "Libro",
  music: "Música",
  game: "Videojuego",
  other: "Otro",
};

export const MEDIA_STATUS_LABELS: Record<MediaStatus, string> = {
  pending: "Pendiente",
  in_progress: "En progreso",
  completed: "Completado",
};

export const CONTINENT_LABELS: Record<ContinentCode, string> = {
  africa: "África",
  americas: "América",
  asia: "Asia",
  europe: "Europa",
  oceania: "Oceanía",
  antarctica: "Antártida",
};

export const DATE_STATUSES = ["proposed", "completed"] as const;
export type DateStatus = (typeof DATE_STATUSES)[number];

export const DATE_STATUS_LABELS: Record<DateStatus, string> = {
  proposed: "Propuesta",
  completed: "Realizada",
};

// ============================================================
// 2. ENTIDADES BASE (Derivadas del esquema Drizzle)
// ============================================================

export type UserProfile = typeof users.$inferSelect;
export type UserSummary = Pick<UserProfile, "id" | "displayName" | "avatarUrl">;

export type MediaItemRecord = typeof mediaItems.$inferSelect;
export type MediaReviewRecord = typeof mediaReviews.$inferSelect;
export type CountryRecord = typeof countries.$inferSelect;
export type GastronomyLogRecord = typeof gastronomyLogs.$inferSelect;
export type DateIdeaRecord = typeof dateIdeas.$inferSelect;

// ============================================================
// 3. MODELOS ENRIQUECIDOS PARA VISTAS Y SERVICIOS
// ============================================================

export interface MediaReviewWithAuthor extends MediaReviewRecord {
  author: UserSummary;
}

export interface MediaItemWithDetails extends MediaItemRecord {
  proposer: UserSummary;
  reviews: MediaReviewWithAuthor[];
}

export interface CountryProgress {
  isoCode: string;
  isoNumeric: string;
  nameEs: string;
  continent: ContinentCode;
  flagPath: string;
  visitCount: number;
  isUnlocked: boolean;
  avgRating: number | null;
  lastEatenAt: string | null;
}

export interface GastronomyLogWithCreator extends GastronomyLogRecord {
  creator: UserSummary;
}

export interface CountryDetail {
  country: CountryProgress;
  logs: GastronomyLogWithCreator[];
}

export interface DateIdeaWithCreator extends DateIdeaRecord {
  creator: UserSummary;
}

// ============================================================
// 4. CONTRATOS DE ESTADÍSTICAS (RF-08) Y SERVER ACTIONS
// ============================================================

export interface MediaCategoryStats {
  category: MediaCategory;
  total: number;
  pending: number;
  inProgress: number;
  completed: number;
}

export interface ContinentProgressStats {
  continent: ContinentCode;
  totalCountries: number;
  unlockedCountries: number;
  completionPercent: number;
}

export interface DashboardStats {
  countries: {
    total: number;
    unlocked: number;
    completionPercent: number;
    totalLogs: number;
    byContinent: ContinentProgressStats[];
  };
  media: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    byCategory: MediaCategoryStats[];
  };
}

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };
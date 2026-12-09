import { eq, relations, sql } from "drizzle-orm";
import {
  boolean,
  char,
  check,
  date,
  index,
  pgEnum,
  pgTable,
  pgView,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// ============================================================
// 1. TIPOS ENUMERADOS (ENUMS)
// ============================================================

export const mediaCategoryEnum = pgEnum("media_category", [
  "movie",
  "series",
  "book",
  "music",
  "game",
  "other",
]);

export const mediaStatusEnum = pgEnum("media_status", [
  "pending",
  "in_progress",
  "completed",
]);

export const continentCodeEnum = pgEnum("continent_code", [
  "africa",
  "americas",
  "asia",
  "europe",
  "oceania",
  "antarctica",
]);

// ============================================================
// 2. SEGURIDAD Y USUARIOS
// ============================================================

// Lista blanca estricta de máximo 2 cuentas (slot 1 y slot 2).
export const allowedEmails = pgTable(
  "allowed_emails",
  {
    slot: smallint("slot").primaryKey(),
    email: varchar("email", { length: 255 }).notNull().unique(),
  },
  () => [
    // Impide físicamente insertar un tercer correo autorizado
    check("chk_allowed_emails_slot", sql`slot IN (1, 2)`),
  ]
);

// Perfil local sincronizado con auth.users de Supabase.
export const users = pgTable("users", {
  id: uuid("id").primaryKey(), // Coincide con auth.users.id
  email: varchar("email", { length: 255 })
    .notNull()
    .unique()
    .references(() => allowedEmails.email, { onDelete: "restrict" }),
  displayName: varchar("display_name", { length: 80 }).notNull(),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ============================================================
// 3. MÓDULO DE CONSUMO MULTIMEDIA
// ============================================================

export const mediaItems = pgTable(
  "media_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 255 }).notNull(),
    category: mediaCategoryEnum("category").notNull(),
    status: mediaStatusEnum("status").notNull().default("pending"),
    proposedBy: uuid("proposed_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    externalUrl: text("external_url"),
    coverUrl: text("cover_url"),
    notes: text("notes"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // Garantiza coherencia entre estado 'completed' y la fecha completed_at
    check(
      "chk_completed_timestamp",
      sql`(status = 'completed' AND completed_at IS NOT NULL) OR (status <> 'completed' AND completed_at IS NULL)`
    ),
    // Acelera filtros combinados y sorteo aleatorio sobre pendientes (RF-04)
    index("idx_media_items_category_status").on(table.category, table.status),
    index("idx_media_items_proposed_by").on(table.proposedBy),
  ]
);

// Calificación y reseña independiente por usuario (sin sobrescribir la del otro).
export const mediaReviews = pgTable(
  "media_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mediaItemId: uuid("media_item_id")
      .notNull()
      .references(() => mediaItems.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rating: smallint("rating").notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // Limita la calificación al rango de 1 a 5 estrellas
    check("chk_media_reviews_rating", sql`rating BETWEEN 1 AND 5`),
    // Permite exactamente una reseña por usuario en cada ítem
    unique("uq_media_review_per_user").on(table.mediaItemId, table.userId),
  ]
);

// ============================================================
// 4. MÓDULO DE MAPA GASTRONÓMICO
// ============================================================

// Catálogo estático de países con doble código ISO para banderas y TopoJSON.
export const countries = pgTable("countries", {
  isoCode: char("iso_code", { length: 2 }).primaryKey(), // Ej: 'MX', 'JP'
  isoNumeric: char("iso_numeric", { length: 3 }).notNull().unique(), // Ej: '484', '392'
  nameEs: varchar("name_es", { length: 100 }).notNull(),
  continent: continentCodeEnum("continent").notNull(),
  flagPath: varchar("flag_path", { length: 120 }).notNull(), // Ej: '/flags/mx.svg'
});

// Registro histórico de platillos/experiencias compartidas por país.
export const gastronomyLogs = pgTable(
  "gastronomy_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    countryIso: char("country_iso", { length: 2 })
      .notNull()
      .references(() => countries.isoCode, { onDelete: "restrict" }),
    dishName: varchar("dish_name", { length: 150 }).notNull(),
    venueName: varchar("venue_name", { length: 150 }),
    isHomemade: boolean("is_homemade").notNull().default(false),
    eatenAt: date("eaten_at").notNull(),
    sharedRating: smallint("shared_rating"),
    notes: text("notes"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // Permite calificación opcional, pero si existe debe estar entre 1 y 5
    check(
      "chk_gastronomy_logs_rating",
      sql`shared_rating IS NULL OR (shared_rating BETWEEN 1 AND 5)`
    ),
    // Acelera la consulta del historial ordenado por fecha al abrir un país (RF-07)
    index("idx_gastronomy_logs_country_date").on(
      table.countryIso,
      table.eatenAt.desc()
    ),
  ]
);

// ============================================================
// 5. VISTA PARA DATE PLANNER
// ============================================================

export const dateStatusEnum = pgEnum("date_status", ["proposed", "completed"]);

export const dateIdeas = pgTable(
  "date_ideas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    location: text("location").notNull(),
    description: text("description"),
    status: dateStatusEnum("status").notNull().default("proposed"),
    completedOn: date("completed_on", { mode: "string" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("date_ideas_status_idx").on(table.status),
    index("date_ideas_created_at_idx").on(table.createdAt),
  ]
);

// ============================================================
// 6. VISTA ANALÍTICA PARA EL MAPA Y ESTADÍSTICAS (RF-06, RF-08)
// ============================================================

export const vCountryProgress = pgView("v_country_progress").as((qb) =>
  qb
    .select({
      isoCode: countries.isoCode,
      isoNumeric: countries.isoNumeric,
      nameEs: countries.nameEs,
      continent: countries.continent,
      flagPath: countries.flagPath,
      visitCount: sql<number>`count(${gastronomyLogs.id})::int`.as(
        "visit_count"
      ),
      isUnlocked: sql<boolean>`(count(${gastronomyLogs.id}) > 0)`.as(
        "is_unlocked"
      ),
      avgRating:
        sql<string | null>`round(avg(${gastronomyLogs.sharedRating}), 2)`.as(
          "avg_rating"
        ),
      lastEatenAt: sql<string | null>`max(${gastronomyLogs.eatenAt})`.as(
        "last_eaten_at"
      ),
    })
    .from(countries)
    .leftJoin(gastronomyLogs, eq(gastronomyLogs.countryIso, countries.isoCode))
    .groupBy(
      countries.isoCode,
      countries.isoNumeric,
      countries.nameEs,
      countries.continent,
      countries.flagPath
    )
);

// ============================================================
// 7. RELACIONES DE DRIZZLE (Para consultas relacionales tipadas)
// ============================================================

export const usersRelations = relations(users, ({ many }) => ({
  proposedMediaItems: many(mediaItems),
  mediaReviews: many(mediaReviews),
  gastronomyLogs: many(gastronomyLogs),
  dateIdeas: many(dateIdeas),
}));

export const mediaItemsRelations = relations(mediaItems, ({ one, many }) => ({
  proposer: one(users, {
    fields: [mediaItems.proposedBy],
    references: [users.id],
  }),
  reviews: many(mediaReviews),
}));

export const mediaReviewsRelations = relations(mediaReviews, ({ one }) => ({
  mediaItem: one(mediaItems, {
    fields: [mediaReviews.mediaItemId],
    references: [mediaItems.id],
  }),
  author: one(users, {
    fields: [mediaReviews.userId],
    references: [users.id],
  }),
}));

export const countriesRelations = relations(countries, ({ many }) => ({
  gastronomyLogs: many(gastronomyLogs),
}));

export const gastronomyLogsRelations = relations(gastronomyLogs, ({ one }) => ({
  country: one(countries, {
    fields: [gastronomyLogs.countryIso],
    references: [countries.isoCode],
  }),
  creator: one(users, {
    fields: [gastronomyLogs.createdBy],
    references: [users.id],
  }),
}));

export const dateIdeasRelations = relations(dateIdeas, ({ one }) => ({
  creator: one(users, {
    fields: [dateIdeas.createdBy],
    references: [users.id],
  }),
}));

export type DateStatus = (typeof dateStatusEnum.enumValues)[number];
export type DateIdea = typeof dateIdeas.$inferSelect;
export type NewDateIdea = typeof dateIdeas.$inferInsert;
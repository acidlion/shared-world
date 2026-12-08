CREATE TYPE "public"."continent_code" AS ENUM('africa', 'americas', 'asia', 'europe', 'oceania', 'antarctica');--> statement-breakpoint
CREATE TYPE "public"."media_category" AS ENUM('movie', 'series', 'book', 'music', 'other');--> statement-breakpoint
CREATE TYPE "public"."media_status" AS ENUM('pending', 'in_progress', 'completed');--> statement-breakpoint
CREATE TABLE "allowed_emails" (
	"slot" smallint PRIMARY KEY NOT NULL,
	"email" varchar(255) NOT NULL,
	CONSTRAINT "allowed_emails_email_unique" UNIQUE("email"),
	CONSTRAINT "chk_allowed_emails_slot" CHECK (slot IN (1, 2))
);
--> statement-breakpoint
CREATE TABLE "countries" (
	"iso_code" char(2) PRIMARY KEY NOT NULL,
	"iso_numeric" char(3) NOT NULL,
	"name_es" varchar(100) NOT NULL,
	"continent" "continent_code" NOT NULL,
	"flag_path" varchar(120) NOT NULL,
	CONSTRAINT "countries_iso_numeric_unique" UNIQUE("iso_numeric")
);
--> statement-breakpoint
CREATE TABLE "gastronomy_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"country_iso" char(2) NOT NULL,
	"dish_name" varchar(150) NOT NULL,
	"venue_name" varchar(150),
	"is_homemade" boolean DEFAULT false NOT NULL,
	"eaten_at" date NOT NULL,
	"shared_rating" smallint,
	"notes" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_gastronomy_logs_rating" CHECK (shared_rating IS NULL OR (shared_rating BETWEEN 1 AND 5))
);
--> statement-breakpoint
CREATE TABLE "media_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(255) NOT NULL,
	"category" "media_category" NOT NULL,
	"status" "media_status" DEFAULT 'pending' NOT NULL,
	"proposed_by" uuid NOT NULL,
	"external_url" text,
	"cover_url" text,
	"notes" text,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chk_completed_timestamp" CHECK ((status = 'completed' AND completed_at IS NOT NULL) OR (status <> 'completed' AND completed_at IS NULL))
);
--> statement-breakpoint
CREATE TABLE "media_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"media_item_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"rating" smallint NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_media_review_per_user" UNIQUE("media_item_id","user_id"),
	CONSTRAINT "chk_media_reviews_rating" CHECK (rating BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" varchar(255) NOT NULL,
	"display_name" varchar(80) NOT NULL,
	"avatar_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "gastronomy_logs" ADD CONSTRAINT "gastronomy_logs_country_iso_countries_iso_code_fk" FOREIGN KEY ("country_iso") REFERENCES "public"."countries"("iso_code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gastronomy_logs" ADD CONSTRAINT "gastronomy_logs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_items" ADD CONSTRAINT "media_items_proposed_by_users_id_fk" FOREIGN KEY ("proposed_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_reviews" ADD CONSTRAINT "media_reviews_media_item_id_media_items_id_fk" FOREIGN KEY ("media_item_id") REFERENCES "public"."media_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_reviews" ADD CONSTRAINT "media_reviews_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_email_allowed_emails_email_fk" FOREIGN KEY ("email") REFERENCES "public"."allowed_emails"("email") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_gastronomy_logs_country_date" ON "gastronomy_logs" USING btree ("country_iso","eaten_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_media_items_category_status" ON "media_items" USING btree ("category","status");--> statement-breakpoint
CREATE INDEX "idx_media_items_proposed_by" ON "media_items" USING btree ("proposed_by");--> statement-breakpoint
CREATE VIEW "public"."v_country_progress" AS (select "countries"."iso_code", "countries"."iso_numeric", "countries"."name_es", "countries"."continent", "countries"."flag_path", count("gastronomy_logs"."id")::int as "visit_count", (count("gastronomy_logs"."id") > 0) as "is_unlocked", round(avg("gastronomy_logs"."shared_rating"), 2) as "avg_rating", max("gastronomy_logs"."eaten_at") as "last_eaten_at" from "countries" left join "gastronomy_logs" on "gastronomy_logs"."country_iso" = "countries"."iso_code" group by "countries"."iso_code", "countries"."iso_numeric", "countries"."name_es", "countries"."continent", "countries"."flag_path");
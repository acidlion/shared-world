import { describe, expect, it } from "vitest";
import {
  createGastronomyLogSchema,
  createMediaItemSchema,
  isValidIsoCalendarDate,
  updateGastronomyLogSchema,
  updateMediaItemSchema,
  upsertMediaReviewSchema,
} from "@/lib/validations";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("Validaciones comunes y esquemas Zod", () => {
  it("rechaza fechas inexistentes del calendario (ej. 30 de febrero)", () => {
    expect(isValidIsoCalendarDate("2026-02-28")).toBe(true);
    expect(isValidIsoCalendarDate("2024-02-29")).toBe(true);
    expect(isValidIsoCalendarDate("2026-02-29")).toBe(false);
    expect(isValidIsoCalendarDate("2026-02-30")).toBe(false);
    expect(isValidIsoCalendarDate("2026-13-01")).toBe(false);
  });

  it("normaliza cadenas vacías a null y bloquea protocolos no HTTP/HTTPS en media", () => {
    const valid = createMediaItemSchema.safeParse({
      title: "  Dune: Part Two  ",
      category: "movie",
      externalUrl: "   ",
      coverUrl: "https://example.com/dune.jpg",
      notes: "",
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.title).toBe("Dune: Part Two");
      expect(valid.data.externalUrl).toBeNull();
      expect(valid.data.notes).toBeNull();
      expect(valid.data.coverUrl).toBe("https://example.com/dune.jpg");
    }

    const unsafeUrl = createMediaItemSchema.safeParse({
      title: "Película maliciosa",
      category: "movie",
      externalUrl: "javascript:alert(1)",
    });

    expect(unsafeUrl.success).toBe(false);
  });

  it("exige al menos un campo al actualizar un elemento multimedia o gastronómico", () => {
    expect(updateMediaItemSchema.safeParse({ id: VALID_UUID }).success).toBe(false);
    expect(updateGastronomyLogSchema.safeParse({ id: VALID_UUID }).success).toBe(
      false
    );
  });

  it("valida rango de calificación entre 1 y 5 en reseñas", () => {
    expect(
      upsertMediaReviewSchema.safeParse({
        mediaItemId: VALID_UUID,
        rating: 0,
      }).success
    ).toBe(false);

    expect(
      upsertMediaReviewSchema.safeParse({
        mediaItemId: VALID_UUID,
        rating: 6,
      }).success
    ).toBe(false);

    expect(
      upsertMediaReviewSchema.safeParse({
        mediaItemId: VALID_UUID,
        rating: 5,
        comment: "Excelente final",
      }).success
    ).toBe(true);
  });

  it("normaliza countryIso a mayúsculas y asigna isHomemade=false por defecto", () => {
    const parsed = createGastronomyLogSchema.safeParse({
      countryIso: "jp",
      dishName: "Ramen Tonkotsu",
      eatenAt: "2026-10-15",
      sharedRating: 5,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.countryIso).toBe("JP");
      expect(parsed.data.isHomemade).toBe(false);
    }
  });
});
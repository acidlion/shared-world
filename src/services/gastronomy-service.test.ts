import { describe, expect, it, vi } from "vitest";
import type { CountryRepository, GastronomyRepository } from "@/repositories";
import type { CountryProgress, GastronomyLogRecord } from "@/types";
import { DomainError } from "./errors";
import { createGastronomyService } from "./gastronomy-service";

const USER_A = "11111111-1111-4111-8111-111111111111";
const LOG_1 = "55555555-5555-4555-8555-555555555555";
const FIXED_DATE = new Date("2026-12-08T18:00:00.000Z");

const JAPAN_PROGRESS: CountryProgress = {
  isoCode: "JP",
  isoNumeric: "392",
  nameEs: "Japón",
  continent: "asia",
  flagPath: "/flags/jp.svg",
  visitCount: 1,
  isUnlocked: true,
  avgRating: 5,
  lastEatenAt: "2026-11-20",
};

function createMockRepos() {
  const countryRepository: CountryRepository = {
    findAllProgress: vi.fn<CountryRepository["findAllProgress"]>().mockResolvedValue([]),
    findProgressByIso: vi
      .fn<CountryRepository["findProgressByIso"]>()
      .mockResolvedValue(null),
  };

  const gastronomyRepository: GastronomyRepository = {
    findByCountryIso: vi
      .fn<GastronomyRepository["findByCountryIso"]>()
      .mockResolvedValue([]),
    findById: vi.fn<GastronomyRepository["findById"]>().mockResolvedValue(null),
    create: vi.fn<GastronomyRepository["create"]>(),
    update: vi.fn<GastronomyRepository["update"]>(),
    delete: vi.fn<GastronomyRepository["delete"]>().mockResolvedValue(true),
  };

  return { countryRepository, gastronomyRepository };
}

describe("gastronomyService", () => {
  it("obtiene el detalle de un país normalizando el código ISO a mayúsculas", async () => {
    const { countryRepository, gastronomyRepository } = createMockRepos();
    vi.mocked(countryRepository.findProgressByIso).mockResolvedValue(JAPAN_PROGRESS);
    vi.mocked(gastronomyRepository.findByCountryIso).mockResolvedValue([]);

    const service = createGastronomyService({
      countryRepository,
      gastronomyRepository,
    });

    const detail = await service.getCountryDetail("jp");

    expect(countryRepository.findProgressByIso).toHaveBeenCalledWith("JP");
    expect(detail.country.nameEs).toBe("Japón");
    expect(detail.logs).toEqual([]);
  });

  it("rechaza crear un registro gastronómico si el país no existe en el catálogo", async () => {
    const { countryRepository, gastronomyRepository } = createMockRepos();
    vi.mocked(countryRepository.findProgressByIso).mockResolvedValue(null);

    const service = createGastronomyService({
      countryRepository,
      gastronomyRepository,
    });

    await expect(
      service.createLog(
        {
          countryIso: "ZZ",
          dishName: "Platillo ficticio",
          eatenAt: "2026-12-01",
        },
        USER_A
      )
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    } satisfies Partial<DomainError>);
  });

  it("crea un registro gastronómico válido asociado al país y al usuario activo", async () => {
    const { countryRepository, gastronomyRepository } = createMockRepos();
    vi.mocked(countryRepository.findProgressByIso).mockResolvedValue(JAPAN_PROGRESS);

    const createdLog: GastronomyLogRecord = {
      id: LOG_1,
      countryIso: "JP",
      dishName: "Okonomiyaki",
      venueName: "Ozú",
      isHomemade: false,
      eatenAt: "2026-11-20",
      sharedRating: 5,
      notes: "Muy recomendado",
      createdBy: USER_A,
      createdAt: FIXED_DATE,
      updatedAt: FIXED_DATE,
    };
    vi.mocked(gastronomyRepository.create).mockResolvedValue(createdLog);

    const service = createGastronomyService({
      countryRepository,
      gastronomyRepository,
    });

    const result = await service.createLog(
      {
        countryIso: "jp",
        dishName: "Okonomiyaki",
        venueName: "Ozú",
        eatenAt: "2026-11-20",
        sharedRating: 5,
        notes: "Muy recomendado",
      },
      USER_A
    );

    expect(gastronomyRepository.create).toHaveBeenCalledWith({
      countryIso: "JP",
      dishName: "Okonomiyaki",
      venueName: "Ozú",
      isHomemade: false,
      eatenAt: "2026-11-20",
      sharedRating: 5,
      notes: "Muy recomendado",
      createdBy: USER_A,
    });
    expect(result.id).toBe(LOG_1);
  });

  it("lanza NOT_FOUND al intentar eliminar un registro inexistente", async () => {
    const { countryRepository, gastronomyRepository } = createMockRepos();
    vi.mocked(gastronomyRepository.delete).mockResolvedValue(false);

    const service = createGastronomyService({
      countryRepository,
      gastronomyRepository,
    });

    await expect(service.deleteLog(LOG_1)).rejects.toMatchObject({
      code: "NOT_FOUND",
    } satisfies Partial<DomainError>);
  });
});
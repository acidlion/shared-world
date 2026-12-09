import type { z } from "zod";
import {
  countryIsoSchema,
  createGastronomyLogSchema,
  formatZodFieldErrors,
  updateGastronomyLogSchema,
  uuidSchema,
} from "@/lib/validations";
import {
  countryRepo,
  gastronomyRepo,
  type CountryRepository,
  type GastronomyRepository,
  type UpdateGastronomyRepoInput,
} from "@/repositories";
import type {
  CountryDetail,
  CountryProgress,
  GastronomyLogRecord,
} from "@/types";
import { DomainError } from "./errors";

export type CreateGastronomyLogServiceInput = z.input<
  typeof createGastronomyLogSchema
>;
export type UpdateGastronomyLogServiceInput = z.input<
  typeof updateGastronomyLogSchema
>;

export interface GastronomyServiceDependencies {
  countryRepository?: CountryRepository;
  gastronomyRepository?: GastronomyRepository;
}

export function createGastronomyService(
  deps: GastronomyServiceDependencies = {}
) {
  const countryRepository = deps.countryRepository ?? countryRepo;
  const gastronomyRepository = deps.gastronomyRepository ?? gastronomyRepo;

  return {
    async listCountriesProgress(): Promise<CountryProgress[]> {
      return countryRepository.findAllProgress();
    },

    async getCountryDetail(isoCode: string): Promise<CountryDetail> {
      const parsedIso = countryIsoSchema.safeParse(isoCode);

      if (!parsedIso.success) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "El código de país no es válido.",
          formatZodFieldErrors(parsedIso.error)
        );
      }

      const country = await countryRepository.findProgressByIso(parsedIso.data);
      if (!country) {
        throw new DomainError(
          "NOT_FOUND",
          `No existe un país registrado con el código ${parsedIso.data}.`
        );
      }

      const logs = await gastronomyRepository.findByCountryIso(country.isoCode);
      return { country, logs };
    },

    async createLog(
      input: CreateGastronomyLogServiceInput,
      userId: string
    ): Promise<GastronomyLogRecord> {
      const parsedUser = uuidSchema.safeParse(userId);
      if (!parsedUser.success) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "El identificador de usuario no es válido.",
          formatZodFieldErrors(parsedUser.error)
        );
      }

      const parsed = createGastronomyLogSchema.safeParse(input);
      if (!parsed.success) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "Los datos de la experiencia gastronómica no son válidos.",
          formatZodFieldErrors(parsed.error)
        );
      }

      const country = await countryRepository.findProgressByIso(
        parsed.data.countryIso
      );
      if (!country) {
        throw new DomainError(
          "NOT_FOUND",
          `El país ${parsed.data.countryIso} no existe en el catálogo.`
        );
      }

      return gastronomyRepository.create({
        countryIso: country.isoCode,
        dishName: parsed.data.dishName,
        venueName: parsed.data.venueName ?? null,
        isHomemade: parsed.data.isHomemade,
        eatenAt: parsed.data.eatenAt,
        sharedRating: parsed.data.sharedRating ?? null,
        notes: parsed.data.notes ?? null,
        createdBy: parsedUser.data,
      });
    },

    async updateLog(
      input: UpdateGastronomyLogServiceInput
    ): Promise<GastronomyLogRecord> {
      const parsed = updateGastronomyLogSchema.safeParse(input);

      if (!parsed.success) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "Los datos de actualización del registro no son válidos.",
          formatZodFieldErrors(parsed.error)
        );
      }

      const { id, dishName, venueName, isHomemade, eatenAt, sharedRating, notes } =
        parsed.data;

      const patch: UpdateGastronomyRepoInput = {};

      if (dishName !== undefined) patch.dishName = dishName;
      if (venueName !== undefined) patch.venueName = venueName;
      if (isHomemade !== undefined) patch.isHomemade = isHomemade;
      if (eatenAt !== undefined) patch.eatenAt = eatenAt;
      if (sharedRating !== undefined) patch.sharedRating = sharedRating;
      if (notes !== undefined) patch.notes = notes;

      const updated = await gastronomyRepository.update(id, patch);
      if (!updated) {
        throw new DomainError(
          "NOT_FOUND",
          "El registro gastronómico no existe."
        );
      }

      return updated;
    },

    async deleteLog(id: string): Promise<void> {
      const parsedId = uuidSchema.safeParse(id);
      if (!parsedId.success) {
        throw new DomainError(
          "VALIDATION_ERROR",
          "El identificador del registro no es válido.",
          formatZodFieldErrors(parsedId.error)
        );
      }

      const deleted = await gastronomyRepository.delete(parsedId.data);
      if (!deleted) {
        throw new DomainError(
          "NOT_FOUND",
          "El registro gastronómico no existe."
        );
      }
    },
  };
}

export const gastronomyService = createGastronomyService();
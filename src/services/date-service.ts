import type { z } from "zod";
import {
  createDateIdeaSchema,
  dateFiltersSchema,
  setDateStatusSchema,
  updateDateIdeaSchema,
  uuidSchema,
} from "@/lib/validations";
import {
  dateRepo as defaultDateRepo,
  type DateFindFilters,
  type DateRepository,
  type UpdateDateRepoInput,
} from "@/repositories";
import type { DateIdeaRecord, DateIdeaWithCreator } from "@/types";
import { DomainError } from "./errors";

export type CreateDateIdeaServiceInput = z.input<typeof createDateIdeaSchema>;
export type UpdateDateIdeaServiceInput = z.input<typeof updateDateIdeaSchema>;
export type SetDateStatusServiceInput = z.input<typeof setDateStatusSchema>;
export type DateFiltersServiceInput = z.input<typeof dateFiltersSchema>;

export interface DateServiceDeps {
  dateRepository?: DateRepository;
  now?: () => Date;
  random?: () => number;
}

interface ParseSchemaLike<T> {
  safeParse(
    data: unknown
  ):
    | { success: true; data: T }
    | {
        success: false;
        error: {
          issues: ReadonlyArray<{
            path: ReadonlyArray<PropertyKey>;
            message: string;
          }>;
        };
      };
}

function parseOrThrow<T>(schema: ParseSchemaLike<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) {
    return result.data;
  }

  const fieldErrors: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.length > 0 ? String(issue.path[0]) : "_form";
    const list = fieldErrors[key] ?? [];
    list.push(issue.message);
    fieldErrors[key] = list;
  }

  const firstMessage =
    result.error.issues[0]?.message ?? "Los datos proporcionados no son válidos.";

  throw new DomainError(
    "VALIDATION_ERROR",
    firstMessage,
    Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined
  );
}

function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createDateService(deps: DateServiceDeps = {}) {
  const dateRepository = deps.dateRepository ?? defaultDateRepo;
  const now = deps.now ?? (() => new Date());
  const random = deps.random ?? Math.random;

  return {
    async listDates(
      filters: DateFiltersServiceInput = {}
    ): Promise<DateIdeaWithCreator[]> {
      const parsed = parseOrThrow(dateFiltersSchema, filters);
      const repoFilters: DateFindFilters = {};

      if (parsed.status !== undefined) {
        repoFilters.status = parsed.status;
      }
      if (parsed.search !== undefined) {
        repoFilters.search = parsed.search;
      }

      return dateRepository.findMany(repoFilters);
    },

    async createDate(
      input: CreateDateIdeaServiceInput,
      createdBy: string
    ): Promise<DateIdeaRecord> {
      const parsed = parseOrThrow(createDateIdeaSchema, input);
      const validUserId = parseOrThrow(uuidSchema, createdBy);

      return dateRepository.create({
        title: parsed.title,
        location: parsed.location,
        description: parsed.description ?? null,
        status: "proposed",
        completedOn: null,
        createdBy: validUserId,
      });
    },

    async updateDate(
      input: UpdateDateIdeaServiceInput
    ): Promise<DateIdeaRecord> {
      const parsed = parseOrThrow(updateDateIdeaSchema, input);
      const existing = await dateRepository.findById(parsed.id);

      if (!existing) {
        throw new DomainError("NOT_FOUND", "La cita solicitada no existe.");
      }

      const nextStatus = parsed.status ?? existing.status;
      const patch: UpdateDateRepoInput = {};

      if (parsed.title !== undefined) patch.title = parsed.title;
      if (parsed.location !== undefined) patch.location = parsed.location;
      if (parsed.description !== undefined) {
        patch.description = parsed.description;
      }
      if (parsed.status !== undefined) patch.status = parsed.status;

      if (nextStatus === "proposed") {
        patch.completedOn = null;
      } else if (parsed.completedOn !== undefined) {
        patch.completedOn = parsed.completedOn ?? formatLocalIsoDate(now());
      } else if (!existing.completedOn) {
        patch.completedOn = formatLocalIsoDate(now());
      }

      const updated = await dateRepository.update(parsed.id, patch);
      if (!updated) {
        throw new DomainError("NOT_FOUND", "No se pudo actualizar la cita.");
      }

      return updated;
    },

    async setDateStatus(
      input: SetDateStatusServiceInput
    ): Promise<DateIdeaRecord> {
      const parsed = parseOrThrow(setDateStatusSchema, input);
      return this.updateDate({
        id: parsed.id,
        status: parsed.status,
        completedOn:
          parsed.status === "completed"
            ? (parsed.completedOn ?? formatLocalIsoDate(now()))
            : null,
      });
    },

    async deleteDate(id: string): Promise<void> {
      const validId = parseOrThrow(uuidSchema, id);
      const deleted = await dateRepository.delete(validId);

      if (!deleted) {
        throw new DomainError("NOT_FOUND", "La cita solicitada no existe.");
      }
    },

    async pickRandomProposedDate(
      filters: Omit<DateFiltersServiceInput, "status"> = {}
    ): Promise<DateIdeaWithCreator | null> {
      const parsed = parseOrThrow(dateFiltersSchema, {
        ...filters,
        status: "proposed",
      });

      const repoFilters: DateFindFilters = { status: "proposed" };
      if (parsed.search !== undefined) {
        repoFilters.search = parsed.search;
      }

      const candidates = await dateRepository.findMany(repoFilters);
      if (candidates.length === 0) {
        return null;
      }

      const randomIndex = Math.floor(random() * candidates.length);
      return candidates[randomIndex] ?? null;
    },
  };
}

export const dateService = createDateService();
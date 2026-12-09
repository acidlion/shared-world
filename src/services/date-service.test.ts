import { describe, expect, it, vi } from "vitest";
import type { DateRepository } from "@/repositories";
import type { DateIdeaRecord, DateIdeaWithCreator } from "@/types";
import { createDateService } from "./date-service";
import { DomainError } from "./errors";

const FIXED_DATE = new Date(2026, 11, 9, 15, 0, 0); // 2026-12-09 hora local

function buildDateIdea(
  overrides: Partial<DateIdeaWithCreator> = {}
): DateIdeaWithCreator {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    title: "Picnic al atardecer",
    location: "Parque del Arte",
    description: "Llevar fruta y juego de mesa",
    status: "proposed",
    completedOn: null,
    createdBy: "22222222-2222-4222-8222-222222222222",
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    creator: {
      id: "22222222-2222-4222-8222-222222222222",
      displayName: "Bruno",
      avatarUrl: null,
    },
    ...overrides,
  };
}

function toRecord(item: DateIdeaWithCreator): DateIdeaRecord {
  const { creator: _creator, ...record } = item;
  void _creator;
  return record;
}

function createMockRepository(
  overrides: Partial<DateRepository> = {}
): DateRepository {
  return {
    findMany: vi.fn().mockResolvedValue([]),
    findById: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

describe("dateService", () => {
  it("asigna la fecha actual al marcar una cita como completed sin fecha explícita", async () => {
    const existing = buildDateIdea();
    const repo = createMockRepository({
      findById: vi.fn().mockResolvedValue(existing),
      update: vi.fn().mockImplementation(async (_id, patch) => ({
        ...toRecord(existing),
        ...patch,
      })),
    });

    const service = createDateService({
      dateRepository: repo,
      now: () => FIXED_DATE,
    });

    const result = await service.setDateStatus({
      id: existing.id,
      status: "completed",
    });

    expect(result.status).toBe("completed");
    expect(result.completedOn).toBe("2026-12-09");
  });

  it("respeta la fecha elegida al marcar una cita como completed", async () => {
    const existing = buildDateIdea();
    const repo = createMockRepository({
      findById: vi.fn().mockResolvedValue(existing),
      update: vi.fn().mockImplementation(async (_id, patch) => ({
        ...toRecord(existing),
        ...patch,
      })),
    });

    const service = createDateService({
      dateRepository: repo,
      now: () => FIXED_DATE,
    });

    const result = await service.setDateStatus({
      id: existing.id,
      status: "completed",
      completedOn: "2026-11-28",
    });

    expect(result.completedOn).toBe("2026-11-28");
  });

  it("limpia completedOn a null al revertir una cita a proposed", async () => {
    const existing = buildDateIdea({
      status: "completed",
      completedOn: "2026-11-28",
    });
    const repo = createMockRepository({
      findById: vi.fn().mockResolvedValue(existing),
      update: vi.fn().mockImplementation(async (_id, patch) => ({
        ...toRecord(existing),
        ...patch,
      })),
    });

    const service = createDateService({
      dateRepository: repo,
      now: () => FIXED_DATE,
    });

    const result = await service.setDateStatus({
      id: existing.id,
      status: "proposed",
    });

    expect(result.status).toBe("proposed");
    expect(result.completedOn).toBeNull();
  });

  it("conserva completedOn original al editar otro campo en una cita ya realizada", async () => {
    const existing = buildDateIdea({
      status: "completed",
      completedOn: "2026-10-15",
    });
    const repo = createMockRepository({
      findById: vi.fn().mockResolvedValue(existing),
      update: vi.fn().mockImplementation(async (_id, patch) => ({
        ...toRecord(existing),
        ...patch,
      })),
    });

    const service = createDateService({
      dateRepository: repo,
      now: () => FIXED_DATE,
    });

    const result = await service.updateDate({
      id: existing.id,
      location: "Jardín Botánico",
    });

    expect(result.location).toBe("Jardín Botánico");
    expect(result.completedOn).toBe("2026-10-15");
  });

  it("lanza DomainError NOT_FOUND al intentar actualizar una cita inexistente", async () => {
    const repo = createMockRepository({
      findById: vi.fn().mockResolvedValue(null),
    });

    const service = createDateService({ dateRepository: repo });

    await expect(
      service.updateDate({
        id: "11111111-1111-4111-8111-111111111111",
        title: "Cena italiana",
      })
    ).rejects.toMatchObject({
      name: "DomainError",
      code: "NOT_FOUND",
    });
  });

  it("lanza DomainError VALIDATION_ERROR con fieldErrors ante datos inválidos", async () => {
    const service = createDateService({
      dateRepository: createMockRepository(),
    });

    await expect(
      service.createDate(
        { title: "A", location: "", description: null },
        "22222222-2222-4222-8222-222222222222"
      )
    ).rejects.toBeInstanceOf(DomainError);
  });

  it("fuerza status='proposed' en pickRandomProposedDate y selecciona de forma determinista", async () => {
    const first = buildDateIdea({
      id: "11111111-1111-4111-8111-111111111111",
      title: "Boliche",
    });
    const second = buildDateIdea({
      id: "33333333-3333-4333-8333-333333333333",
      title: "Museo",
    });
    const repo = createMockRepository({
      findMany: vi.fn().mockResolvedValue([first, second]),
    });

    const service = createDateService({
      dateRepository: repo,
      random: () => 0.8,
    });

    const picked = await service.pickRandomProposedDate({ search: "m" });

    expect(repo.findMany).toHaveBeenCalledWith({
      status: "proposed",
      search: "m",
    });
    expect(picked?.id).toBe(second.id);
  });
});
"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarCheck2,
  CalendarHeart,
  CheckCircle2,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteDateIdeaAction,
  pickRandomDateAction,
  setDateStatusAction,
} from "@/app/(dashboard)/dates/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DATE_STATUS_LABELS,
  type DateIdeaWithCreator,
  type DateStatus,
} from "@/types";
import { DateFormDialog } from "./date-form-dialog";

type StatusFilter = "all" | DateStatus;

interface DatesWorkspaceProps {
  items: DateIdeaWithCreator[];
}

function getTodayLocalIsoDate(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatIsoDateEs(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  const [year, month, day] = parts;

  if (
    parts.length !== 3 ||
    year === undefined ||
    month === undefined ||
    day === undefined ||
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day)
  ) {
    return isoDate;
  }

  const localDate = new Date(year, month - 1, day);

  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(localDate);
}

export function DatesWorkspace({ items }: DatesWorkspaceProps) {
  const router = useRouter();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingDate, setEditingDate] = useState<DateIdeaWithCreator | null>(
    null
  );

  const [completingDate, setCompletingDate] =
    useState<DateIdeaWithCreator | null>(null);
  const [completedOnInput, setCompletedOnInput] = useState("");
  const [isSavingStatus, setIsSavingStatus] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);

  const [randomPick, setRandomPick] = useState<DateIdeaWithCreator | null>(
    null
  );
  const [isPickingRandom, setIsPickingRandom] = useState(false);

  const counts = useMemo(() => {
    let proposed = 0;
    let completed = 0;

    for (const item of items) {
      if (item.status === "proposed") {
        proposed += 1;
      } else {
        completed += 1;
      }
    }

    return { total: items.length, proposed, completed };
  }, [items]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }

      if (!query) {
        return true;
      }

      const inTitle = item.title.toLowerCase().includes(query);
      const inLocation = item.location.toLowerCase().includes(query);
      const inDescription =
        item.description?.toLowerCase().includes(query) ?? false;

      return inTitle || inLocation || inDescription;
    });
  }, [items, statusFilter, searchQuery]);

  function openCreateDialog() {
    setEditingDate(null);
    setIsFormOpen(true);
  }

  function openEditDialog(item: DateIdeaWithCreator) {
    setEditingDate(item);
    setIsFormOpen(true);
  }

  function openCompleteDialog(item: DateIdeaWithCreator) {
    setCompletingDate(item);
    setCompletedOnInput(item.completedOn ?? getTodayLocalIsoDate());
  }

  async function handleConfirmComplete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!completingDate) return;

    setIsSavingStatus(true);
    try {
      const result = await setDateStatusAction({
        id: completingDate.id,
        status: "completed",
        completedOn: completedOnInput || getTodayLocalIsoDate(),
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(`"${completingDate.title}" marcada como realizada.`);
      setCompletingDate(null);
      setRandomPick(null);
      router.refresh();
    } finally {
      setIsSavingStatus(false);
    }
  }

  async function handleRevertToProposed(item: DateIdeaWithCreator) {
    setBusyId(item.id);
    try {
      const result = await setDateStatusAction({
        id: item.id,
        status: "proposed",
        completedOn: null,
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(`"${item.title}" volvió a propuestas.`);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: DateIdeaWithCreator) {
    const confirmed = window.confirm(
      `¿Eliminar la cita "${item.title}"? Esta acción no se puede deshacer.`
    );
    if (!confirmed) return;

    setBusyId(item.id);
    try {
      const result = await deleteDateIdeaAction(item.id);

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success("Cita eliminada.");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function handleRandomPick() {
    setIsPickingRandom(true);
    try {
      const trimmedSearch = searchQuery.trim();
      const result = await pickRandomDateAction(
        trimmedSearch.length > 0 ? { search: trimmedSearch } : {}
      );

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      if (!result.data) {
        toast.info(
          "No hay citas propuestas que coincidan con la búsqueda actual."
        );
        return;
      }

      setRandomPick(result.data);
    } finally {
      setIsPickingRandom(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Encabezado y acciones principales */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <CalendarHeart className="h-6 w-6 text-primary" />
            Citas e ideas
          </h1>
          <p className="text-sm text-muted-foreground">
            Puedes proponer planes con lugar y detalles, y registrar la fecha cuando
            lo hagamos realidad.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleRandomPick}
            disabled={isPickingRandom || counts.proposed === 0}
          >
            {isPickingRandom ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Shuffle className="mr-2 h-4 w-4" />
            )}
            ¿Qué hacemos hoy?
          </Button>

          <Button type="button" onClick={openCreateDialog}>
            <Plus className="mr-2 h-4 w-4" />
            Nueva cita
          </Button>
        </div>
      </div>

      {/* Filtros y buscador */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={statusFilter === "all" ? "default" : "outline"}
            onClick={() => setStatusFilter("all")}
          >
            Todas ({counts.total})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={statusFilter === "proposed" ? "default" : "outline"}
            onClick={() => setStatusFilter("proposed")}
          >
            Propuestas ({counts.proposed})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={statusFilter === "completed" ? "default" : "outline"}
            onClick={() => setStatusFilter("completed")}
          >
            Realizadas ({counts.completed})
          </Button>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Buscar por título o lugar..."
            className="pl-9"
          />
        </div>
      </div>

      {/* Listado de citas */}
      {filteredItems.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <CalendarHeart className="h-10 w-10 text-muted-foreground/60" />
            <div className="space-y-1">
              <p className="font-medium">
                {items.length === 0
                  ? "Todavía no hay citas registradas"
                  : "No hay citas que coincidan con los filtros"}
              </p>
              <p className="text-sm text-muted-foreground">
                {items.length === 0
                  ? "Empiecen agregando su primera idea de salida o plan especial."
                  : "Prueba cambiando el filtro de estado o borrando el texto de búsqueda."}
              </p>
            </div>
            {items.length === 0 ? (
              <Button type="button" onClick={openCreateDialog}>
                <Plus className="mr-2 h-4 w-4" />
                Proponer primera cita
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const isCompleted = item.status === "completed";
            const isItemBusy = busyId === item.id;

            return (
              <Card key={item.id} className="flex flex-col justify-between">
                <CardHeader className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant={isCompleted ? "default" : "secondary"}>
                      {isCompleted ? (
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                      ) : (
                        <Sparkles className="mr-1 h-3 w-3" />
                      )}
                      {DATE_STATUS_LABELS[item.status]}
                    </Badge>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => openEditDialog(item)}
                        disabled={isItemBusy}
                        aria-label={`Editar ${item.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => handleDelete(item)}
                        disabled={isItemBusy}
                        aria-label={`Eliminar ${item.title}`}
                      >
                        {isItemBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <CardTitle className="text-lg leading-snug">
                    {item.title}
                  </CardTitle>

                  <CardDescription className="flex items-center gap-1.5 text-sm">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.location}</span>
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3">
                  {item.description ? (
                    <p className="whitespace-pre-line text-sm text-muted-foreground">
                      {item.description}
                    </p>
                  ) : null}

                  {isCompleted && item.completedOn ? (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                      <CalendarCheck2 className="h-3.5 w-3.5 text-primary" />
                      <span>
                        Realizada el {formatIsoDateEs(item.completedOn)}
                      </span>
                    </div>
                  ) : null}

                  <p className="text-xs text-muted-foreground">
                    Propuesta por {item.creator.displayName || "Usuario"}
                  </p>
                </CardContent>

                <CardFooter>
                  {isCompleted ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => handleRevertToProposed(item)}
                      disabled={isItemBusy}
                    >
                      {isItemBusy ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <RotateCcw className="mr-2 h-4 w-4" />
                      )}
                      Mover a propuestas
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      className="w-full"
                      onClick={() => openCompleteDialog(item)}
                      disabled={isItemBusy}
                    >
                      <CalendarCheck2 className="mr-2 h-4 w-4" />
                      Marcar como realizada
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Diálogo para crear o editar una cita */}
      <DateFormDialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) setEditingDate(null);
        }}
        editingDate={editingDate}
        onSuccess={() => {
          setIsFormOpen(false);
          setEditingDate(null);
          router.refresh();
        }}
      />

      {/* Diálogo para elegir fecha al marcar como realizada */}
      <Dialog
        open={completingDate !== null}
        onOpenChange={(open) => {
          if (!open) setCompletingDate(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Marcar cita como realizada</DialogTitle>
            <DialogDescription>
              Elige la fecha en que hicieron{" "}
              <span className="font-medium text-foreground">
                {completingDate?.title}
              </span>
              .
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleConfirmComplete} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="complete-date-input">Fecha</Label>
              <Input
                id="complete-date-input"
                type="date"
                value={completedOnInput}
                onChange={(event) => setCompletedOnInput(event.target.value)}
                required
                disabled={isSavingStatus}
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCompletingDate(null)}
                disabled={isSavingStatus}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSavingStatus}>
                {isSavingStatus ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <CalendarCheck2 className="mr-2 h-4 w-4" />
                )}
                Guardar fecha
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Diálogo de sorteo aleatorio */}
      <Dialog
        open={randomPick !== null}
        onOpenChange={(open) => {
          if (!open) setRandomPick(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Plan elegido al azar</DialogTitle>
            <DialogDescription>
              Seleccionado entre sus citas propuestas actuales.
            </DialogDescription>
          </DialogHeader>

          {randomPick ? (
            <div className="space-y-2 rounded-lg border bg-muted/40 p-4">
              <h3 className="text-lg font-semibold">{randomPick.title}</h3>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4 shrink-0" />
                <span>{randomPick.location}</span>
              </p>
              {randomPick.description ? (
                <p className="pt-1 text-sm text-muted-foreground">
                  {randomPick.description}
                </p>
              ) : null}
            </div>
          ) : null}

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={handleRandomPick}
              disabled={isPickingRandom}
            >
              {isPickingRandom ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Shuffle className="mr-2 h-4 w-4" />
              )}
              Sortear otra
            </Button>

            {randomPick ? (
              <Button
                type="button"
                onClick={() => {
                  const chosen = randomPick;
                  setRandomPick(null);
                  openCompleteDialog(chosen);
                }}
              >
                <CalendarCheck2 className="mr-2 h-4 w-4" />
                Marcar como realizada
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
"use client";

import {
  ExternalLink,
  Film,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Trash2,
} from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  deleteMediaAction,
  pickRandomMediaAction,
  updateMediaStatusAction,
} from "@/app/(dashboard)/media/actions";
import { EmptyState, PageHeader, UserAvatar } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  MEDIA_CATEGORIES,
  MEDIA_CATEGORY_LABELS,
  MEDIA_STATUS_LABELS,
  MEDIA_STATUSES,
  type MediaCategory,
  type MediaItemWithDetails,
  type MediaStatus,
  type UserSummary,
} from "@/types";
import { MediaCard } from "./media-card";
import { MediaFormDialog } from "./media-form-dialog";
import { MediaReviewDialog } from "./media-review-dialog";

interface MediaWorkspaceProps {
  items: MediaItemWithDetails[];
  users: UserSummary[];
  currentUserId: string;
}

const FILTER_SELECT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function MediaWorkspace({
  items,
  users,
  currentUserId,
}: MediaWorkspaceProps) {
  // Estado de filtros locales (instantáneos en cliente y compartidos con el sorteo servidor)
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<MediaCategory | "all">(
    "all"
  );
  const [statusFilter, setStatusFilter] = useState<MediaStatus | "all">("all");
  const [proposerFilter, setProposerFilter] = useState<string>("all");

  // Modales controlados por ID para leer siempre la versión más reciente de `items`
  const [formOpen, setFormOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [reviewItemId, setReviewItemId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MediaItemWithDetails | null>(
    null
  );
  const [randomPick, setRandomPick] = useState<MediaItemWithDetails | null>(
    null
  );

  const [isDeleting, startDeleteTransition] = useTransition();
  const [isPickingRandom, startRandomTransition] = useTransition();
  const [isStartingPicked, startPickedTransition] = useTransition();

  const editingItem = useMemo(
    () =>
      editingItemId
        ? (items.find((item) => item.id === editingItemId) ?? null)
        : null,
    [items, editingItemId]
  );

  const reviewItem = useMemo(
    () =>
      reviewItemId
        ? (items.find((item) => item.id === reviewItemId) ?? null)
        : null,
    [items, reviewItemId]
  );

  const filteredItems = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }

      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }

      if (proposerFilter !== "all" && item.proposedBy !== proposerFilter) {
        return false;
      }

      if (
        normalizedSearch.length > 0 &&
        !item.title.toLowerCase().includes(normalizedSearch)
      ) {
        return false;
      }

      return true;
    });
  }, [items, search, categoryFilter, statusFilter, proposerFilter]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    categoryFilter !== "all" ||
    statusFilter !== "all" ||
    proposerFilter !== "all";

  function resetFilters() {
    setSearch("");
    setCategoryFilter("all");
    setStatusFilter("all");
    setProposerFilter("all");
  }

  function openCreateDialog() {
    setEditingItemId(null);
    setFormOpen(true);
  }

  function openEditDialog(item: MediaItemWithDetails) {
    setEditingItemId(item.id);
    setFormOpen(true);
  }

  function handleRandomPick() {
    startRandomTransition(async () => {
      const filters: {
        search?: string;
        category?: MediaCategory;
        proposedBy?: string;
      } = {};

      if (search.trim().length > 0) {
        filters.search = search.trim();
      }
      if (categoryFilter !== "all") {
        filters.category = categoryFilter;
      }
      if (proposerFilter !== "all") {
        filters.proposedBy = proposerFilter;
      }

      const result = await pickRandomMediaAction(filters);

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      if (!result.data) {
        toast.info(
          "No hay elementos pendientes ni en progreso que coincidan con los filtros actuales."
        );
        return;
      }

      setRandomPick(result.data);
    });
  }

  function handleStartPickedItem() {
    if (!randomPick) {
      return;
    }

    const targetId = randomPick.id;
    const targetTitle = randomPick.title;

    startPickedTransition(async () => {
      const result = await updateMediaStatusAction({
        id: targetId,
        status: "in_progress",
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(`"${targetTitle}" pasó a En progreso.`);
      setRandomPick(null);
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }

    const targetId = deleteTarget.id;

    startDeleteTransition(async () => {
      const result = await deleteMediaAction(targetId);

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success("Elemento eliminado de la lista.");
      setDeleteTarget(null);
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lista compartida"
        description="Películas, series, libros y música con reseñas independientes."
        actions={
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={handleRandomPick}
              disabled={isPickingRandom}
              className="flex-1 sm:flex-none"
            >
              {isPickingRandom ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Shuffle className="mr-2 h-4 w-4" />
              )}
              ¿Qué vemos hoy?
            </Button>

            <Button
              type="button"
              onClick={openCreateDialog}
              className="flex-1 sm:flex-none"
            >
              <Plus className="mr-2 h-4 w-4" />
              Agregar
            </Button>
          </div>
        }
      />

      {/* Barra de búsqueda y filtros combinados */}
      <div className="space-y-3 rounded-xl border bg-card p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por título..."
              aria-label="Buscar por título"
              className="pl-9"
            />
          </div>

          <select
            aria-label="Filtrar por categoría"
            value={categoryFilter}
            onChange={(event) =>
              setCategoryFilter(event.target.value as MediaCategory | "all")
            }
            className={FILTER_SELECT_CLASS}
          >
            <option value="all">Todas las categorías</option>
            {MEDIA_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {MEDIA_CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por estado"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value as MediaStatus | "all")
            }
            className={FILTER_SELECT_CLASS}
          >
            <option value="all">Todos los estados</option>
            {MEDIA_STATUSES.map((status) => (
              <option key={status} value={status}>
                {MEDIA_STATUS_LABELS[status]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por quien recomendó"
            value={proposerFilter}
            onChange={(event) => setProposerFilter(event.target.value)}
            className={FILTER_SELECT_CLASS}
          >
            <option value="all">Recomendado por cualquiera</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.displayName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            Mostrando{" "}
            <strong className="font-medium text-foreground">
              {filteredItems.length}
            </strong>{" "}
            de {items.length}{" "}
            {items.length === 1 ? "elemento" : "elementos"}
          </span>

          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-7 px-2 text-xs"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Limpiar filtros
            </Button>
          ) : null}
        </div>
      </div>

      {/* Cuadrícula de contenido o estados vacíos */}
      {items.length === 0 ? (
        <EmptyState
          icon={<Film className="h-6 w-6" />}
          title="Todavía no hay elementos en la lista"
          description="Agrega la primera película, serie, libro o álbum que quieran disfrutar juntos."
          action={
            <Button type="button" onClick={openCreateDialog}>
              <Plus className="mr-2 h-4 w-4" />
              Agregar primer elemento
            </Button>
          }
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="Sin resultados para estos filtros"
          description="Prueba ajustando la búsqueda o limpia los filtros para ver toda la lista."
          action={
            <Button type="button" variant="outline" onClick={resetFilters}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Limpiar filtros
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredItems.map((item) => (
            <MediaCard
              key={item.id}
              item={item}
              currentUserId={currentUserId}
              onEdit={openEditDialog}
              onReview={(selected) => setReviewItemId(selected.id)}
              onDelete={(selected) => setDeleteTarget(selected)}
            />
          ))}
        </div>
      )}

      {/* Modal de creación y edición */}
      <MediaFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) {
            setEditingItemId(null);
          }
        }}
        item={editingItem}
      />

      {/* Modal de reseña individual */}
      <MediaReviewDialog
        open={reviewItem !== null}
        onOpenChange={(open) => {
          if (!open) {
            setReviewItemId(null);
          }
        }}
        item={reviewItem}
        currentUserId={currentUserId}
      />

      {/* Modal de resultado del sorteo aleatorio (RF-04) */}
      <Dialog
        open={randomPick !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRandomPick(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shuffle className="h-5 w-5 text-primary" />
              <span>Elegido al azar</span>
            </DialogTitle>
            <DialogDescription>
              Seleccionado al azar entre los elementos pendientes y en progreso con tus
              filtros actuales.
            </DialogDescription>
          </DialogHeader>

          {randomPick ? (
            <div className="space-y-3 rounded-lg border bg-muted/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary">
                  {MEDIA_CATEGORY_LABELS[randomPick.category]}
                </Badge>
                <Badge variant="outline">
                  {MEDIA_STATUS_LABELS[randomPick.status]}
                </Badge>
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <UserAvatar
                    name={randomPick.proposer.displayName}
                    size="sm"
                    className="h-5 w-5 text-[10px]"
                  />
                  <span>{randomPick.proposer.displayName}</span>
                </span>
              </div>

              <p className="text-lg font-semibold leading-snug">
                {randomPick.title}
              </p>

              {randomPick.notes ? (
                <p className="text-sm whitespace-pre-line text-muted-foreground">
                  {randomPick.notes}
                </p>
              ) : null}

              {randomPick.externalUrl ? (
                <a
                  href={randomPick.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                >
                  <ExternalLink className="h-4 w-4" />
                  Abrir enlace de referencia
                </a>
              ) : null}
            </div>
          ) : null}

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={handleRandomPick}
              disabled={isPickingRandom || isStartingPicked}
            >
              {isPickingRandom ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Shuffle className="mr-2 h-4 w-4" />
              )}
              Sortear otro
            </Button>

            {randomPick?.status === "pending" ? (
              <Button
                type="button"
                onClick={handleStartPickedItem}
                disabled={isStartingPicked || isPickingRandom}
              >
                {isStartingPicked ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Play className="mr-2 h-4 w-4" />
                )}
                Empezar ahora
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de confirmación de borrado */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeleteTarget(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Eliminar elemento</DialogTitle>
            <DialogDescription>
              ¿Seguro que deseas eliminar{" "}
              <span className="font-medium text-foreground">
                {deleteTarget?.title}
              </span>
              ? También se eliminarán sus calificaciones y reseñas asociadas.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Eliminando...
                </>
              ) : (
                <>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Eliminar
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
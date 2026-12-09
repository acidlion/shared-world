"use client";

import { Loader2, Save } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import {
  createMediaAction,
  updateMediaAction,
} from "@/app/(dashboard)/media/actions";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  MEDIA_CATEGORIES,
  MEDIA_CATEGORY_LABELS,
  MEDIA_STATUS_LABELS,
  MEDIA_STATUSES,
  type MediaCategory,
  type MediaItemWithDetails,
  type MediaStatus,
} from "@/types";

interface MediaFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: MediaItemWithDetails | null;
}

const NATIVE_SELECT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

interface MediaFormBodyProps {
  item: MediaItemWithDetails | null;
  onClose: () => void;
}

function MediaFormBody({ item, onClose }: MediaFormBodyProps) {
  const isEditing = item !== null;

  const [title, setTitle] = useState(item?.title ?? "");
  const [category, setCategory] = useState<MediaCategory>(
    item?.category ?? "movie"
  );
  const [status, setStatus] = useState<MediaStatus>(item?.status ?? "pending");
  const [externalUrl, setExternalUrl] = useState(item?.externalUrl ?? "");
  const [coverUrl, setCoverUrl] = useState(item?.coverUrl ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    startTransition(async () => {
      const result = isEditing
        ? await updateMediaAction({
            id: item.id,
            title,
            category,
            status,
            externalUrl,
            coverUrl,
            notes,
          })
        : await createMediaAction({
            title,
            category,
            externalUrl,
            coverUrl,
            notes,
          });

      if (!result.ok) {
        setFormError(result.error);
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        toast.error(result.error);
        return;
      }

      toast.success(
        isEditing
          ? "Elemento actualizado correctamente."
          : "Elemento agregado a la lista compartida."
      );
      onClose();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="media-title">Título *</Label>
        <Input
          id="media-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Ej. El viaje de Chihiro, Severance, Cien años de soledad..."
          maxLength={255}
          required
          disabled={isPending}
        />
        {fieldErrors.title?.[0] ? (
          <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
        ) : null}
      </div>

      <div className={isEditing ? "grid gap-4 sm:grid-cols-2" : "space-y-2"}>
        <div className="space-y-2">
          <Label htmlFor="media-category">Categoría *</Label>
          <select
            id="media-category"
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as MediaCategory)
            }
            disabled={isPending}
            className={NATIVE_SELECT_CLASS}
          >
            {MEDIA_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {MEDIA_CATEGORY_LABELS[value]}
              </option>
            ))}
          </select>
        </div>

        {isEditing ? (
          <div className="space-y-2">
            <Label htmlFor="media-status">Estado</Label>
            <select
              id="media-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as MediaStatus)}
              disabled={isPending}
              className={NATIVE_SELECT_CLASS}
            >
              {MEDIA_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {MEDIA_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="media-external-url">Enlace de referencia (opcional)</Label>
        <Input
          id="media-external-url"
          type="url"
          value={externalUrl}
          onChange={(event) => setExternalUrl(event.target.value)}
          placeholder="https://www.imdb.com/..., Letterboxd, Spotify, Goodreads..."
          disabled={isPending}
        />
        {fieldErrors.externalUrl?.[0] ? (
          <p className="text-xs text-destructive">
            {fieldErrors.externalUrl[0]}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="media-cover-url">URL de portada (opcional)</Label>
        <Input
          id="media-cover-url"
          type="url"
          value={coverUrl}
          onChange={(event) => setCoverUrl(event.target.value)}
          placeholder="https://..."
          disabled={isPending}
        />
        {fieldErrors.coverUrl?.[0] ? (
          <p className="text-xs text-destructive">{fieldErrors.coverUrl[0]}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="media-notes">Notas o motivo de recomendación</Label>
        <Textarea
          id="media-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Dónde verla, por qué la recomendamos, temporada pendiente..."
          rows={3}
          maxLength={2000}
          disabled={isPending}
        />
        {fieldErrors.notes?.[0] ? (
          <p className="text-xs text-destructive">{fieldErrors.notes[0]}</p>
        ) : null}
      </div>

      {formError ? (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      ) : null}

      <DialogFooter className="gap-2 sm:gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isPending}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Guardando...
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" />
              {isEditing ? "Guardar cambios" : "Agregar a la lista"}
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * Modal controlado para crear o editar un elemento multimedia.
 */
export function MediaFormDialog({
  open,
  onOpenChange,
  item,
}: MediaFormDialogProps) {
  const isEditing = item !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar elemento" : "Agregar a la lista compartida"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Actualiza los detalles o cambia el estado de este elemento."
              : "Añade una película, serie, libro o álbum para disfrutar juntos."}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <MediaFormBody
            key={item?.id ?? "new-media"}
            item={item}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
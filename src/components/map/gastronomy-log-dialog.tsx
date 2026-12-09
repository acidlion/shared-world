"use client";

import { Home, Loader2, Save, Star, Utensils, X } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import {
  createGastronomyLogAction,
  updateGastronomyLogAction,
} from "@/app/(dashboard)/map/actions";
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
import { cn } from "@/lib/utils";
import type { CountryProgress, GastronomyLogWithCreator } from "@/types";

interface GastronomyLogDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  country: CountryProgress | null;
  log: GastronomyLogWithCreator | null;
  onSaved: () => void;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

interface GastronomyLogFormBodyProps {
  country: CountryProgress;
  log: GastronomyLogWithCreator | null;
  onClose: () => void;
  onSaved: () => void;
}

function GastronomyLogFormBody({
  country,
  log,
  onClose,
  onSaved,
}: GastronomyLogFormBodyProps) {
  const isEditing = log !== null;

  const [dishName, setDishName] = useState(log?.dishName ?? "");
  const [eatenAt, setEatenAt] = useState(log?.eatenAt ?? getTodayIsoDate());
  const [isHomemade, setIsHomemade] = useState(log?.isHomemade ?? false);
  const [venueName, setVenueName] = useState(log?.venueName ?? "");
  const [sharedRating, setSharedRating] = useState<number | null>(
    log?.sharedRating ?? null
  );
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const [notes, setNotes] = useState(log?.notes ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const displayedStars = hoveredStar ?? sharedRating ?? 0;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    startTransition(async () => {
      const result = isEditing
        ? await updateGastronomyLogAction({
            id: log.id,
            dishName,
            eatenAt,
            isHomemade,
            venueName,
            sharedRating,
            notes,
          })
        : await createGastronomyLogAction({
            countryIso: country.isoCode,
            dishName,
            eatenAt,
            isHomemade,
            venueName,
            sharedRating,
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
          ? "Experiencia gastronómica actualizada."
          : country.isUnlocked
            ? `Nuevo platillo registrado en ${country.nameEs}.`
            : `¡Desbloquearon ${country.nameEs} en el mapa!`
      );
      onSaved();
      onClose();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="dish-name">Platillo o comida *</Label>
        <Input
          id="dish-name"
          value={dishName}
          onChange={(event) => setDishName(event.target.value)}
          placeholder="Ej. Ramen Tonkotsu, Ceviche clásico, Pad Thai..."
          maxLength={150}
          required
          disabled={isPending}
        />
        {fieldErrors.dishName?.[0] ? (
          <p className="text-xs text-destructive">{fieldErrors.dishName[0]}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="eaten-at">Fecha *</Label>
          <Input
            id="eaten-at"
            type="date"
            value={eatenAt}
            onChange={(event) => setEatenAt(event.target.value)}
            required
            disabled={isPending}
          />
          {fieldErrors.eatenAt?.[0] ? (
            <p className="text-xs text-destructive">{fieldErrors.eatenAt[0]}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label>Modalidad</Label>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={!isHomemade ? "default" : "outline"}
              size="sm"
              disabled={isPending}
              onClick={() => setIsHomemade(false)}
              className="h-9"
            >
              <Utensils className="mr-1.5 h-3.5 w-3.5" />
              Lugar
            </Button>
            <Button
              type="button"
              variant={isHomemade ? "default" : "outline"}
              size="sm"
              disabled={isPending}
              onClick={() => setIsHomemade(true)}
              className="h-9"
            >
              <Home className="mr-1.5 h-3.5 w-3.5" />
              En casa
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="venue-name">
          {isHomemade
            ? "Receta o referencia (opcional)"
            : "Restaurante o lugar (opcional)"}
        </Label>
        <Input
          id="venue-name"
          value={venueName}
          onChange={(event) => setVenueName(event.target.value)}
          placeholder={
            isHomemade
              ? "Ej. Receta casera, video de YouTube..."
              : "Ej. Ozú, Mercado local, Pizzería..."
          }
          maxLength={150}
          disabled={isPending}
        />
        {fieldErrors.venueName?.[0] ? (
          <p className="text-xs text-destructive">{fieldErrors.venueName[0]}</p>
        ) : null}
      </div>

      {/* Calificación compartida opcional (1-5 estrellas o sin calificar) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Calificación compartida (opcional)</Label>
          {sharedRating !== null ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => setSharedRating(null)}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
              Quitar
            </button>
          ) : null}
        </div>
        <div
          role="radiogroup"
          aria-label="Calificación compartida"
          className="inline-flex items-center gap-1"
          onMouseLeave={() => setHoveredStar(null)}
        >
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={sharedRating === star}
              aria-label={`${star} ${star === 1 ? "estrella" : "estrellas"}`}
              disabled={isPending}
              onMouseEnter={() => setHoveredStar(star)}
              onClick={() => setSharedRating(star)}
              className="rounded-md p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              <Star
                className={cn(
                  "h-6 w-6 transition-colors",
                  star <= displayedStars
                    ? "fill-amber-400 text-amber-400"
                    : "text-muted-foreground/35 hover:text-amber-300"
                )}
              />
            </button>
          ))}
          <span className="ml-2 text-xs text-muted-foreground">
            {sharedRating !== null ? `${sharedRating} / 5` : "Sin calificar"}
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="gastronomy-notes">Notas o recuerdos (opcional)</Label>
        <Textarea
          id="gastronomy-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Qué les gustó más, qué volverían a pedir, ingredientes clave..."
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
              {isEditing ? "Guardar cambios" : "Registrar experiencia"}
            </>
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * Modal controlado para crear o editar un platillo asociado a un país del mapa.
 */
export function GastronomyLogDialog({
  open,
  onOpenChange,
  country,
  log,
  onSaved,
}: GastronomyLogDialogProps) {
  const isEditing = log !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            {country ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={country.flagPath}
                alt={`Bandera de ${country.nameEs}`}
                className="h-4 w-6 rounded-[2px] border object-cover"
              />
            ) : null}
            <span>
              {isEditing
                ? "Editar experiencia"
                : `Registrar platillo · ${country?.nameEs ?? ""}`}
            </span>
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Actualiza los datos de esta experiencia gastronómica."
              : "Al guardar tu primer platillo en este país, se desbloqueará automáticamente en el mapa."}
          </DialogDescription>
        </DialogHeader>

        {open && country ? (
          <GastronomyLogFormBody
            key={`${country.isoCode}-${log?.id ?? "new"}`}
            country={country}
            log={log}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
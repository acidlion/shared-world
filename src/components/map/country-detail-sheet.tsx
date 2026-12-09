"use client";

import {
  Calendar,
  Home,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Utensils,
} from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteGastronomyLogAction } from "@/app/(dashboard)/map/actions";
import { StarRatingDisplay } from "@/components/media";
import { UserAvatar } from "@/components/shared";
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
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CONTINENT_LABELS,
  type CountryDetail,
  type CountryProgress,
  type GastronomyLogWithCreator,
} from "@/types";

interface CountryDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  country: CountryProgress | null;
  detail: CountryDetail | null;
  isLoading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  onAddLog: () => void;
  onEditLog: (log: GastronomyLogWithCreator) => void;
  onDeletedLog: () => void;
}

/**
 * Formatea una fecha YYYY-MM-DD en UTC para evitar desfases de -1 día por zona horaria.
 */
function formatIsoDateEs(isoDate: string): string {
  const parts = isoDate.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];

  if (!year || !month || !day) {
    return isoDate;
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(utcDate);
}

export function CountryDetailSheet({
  open,
  onOpenChange,
  country,
  detail,
  isLoading,
  errorMessage,
  onRetry,
  onAddLog,
  onEditLog,
  onDeletedLog,
}: CountryDetailSheetProps) {
  const [deleteTarget, setDeleteTarget] =
    useState<GastronomyLogWithCreator | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  // Usa siempre el resumen más fresco si el detalle cargado corresponde al mismo país
  const activeCountry =
    detail && country && detail.country.isoCode === country.isoCode
      ? detail.country
      : country;

  const logs =
    detail && activeCountry && detail.country.isoCode === activeCountry.isoCode
      ? detail.logs
      : [];

  function handleConfirmDelete() {
    if (!deleteTarget) {
      return;
    }

    const targetId = deleteTarget.id;

    startDeleteTransition(async () => {
      const result = await deleteGastronomyLogAction(targetId);

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success("Experiencia eliminada de la bitácora.");
      setDeleteTarget(null);
      onDeletedLog();
    });
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 sm:max-w-lg"
        >
          {activeCountry ? (
            <>
              <SheetHeader className="space-y-3 border-b px-6 py-5 text-left">
                <div className="flex items-start gap-3 pr-6">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeCountry.flagPath}
                    alt={`Bandera de ${activeCountry.nameEs}`}
                    className="mt-0.5 h-8 w-12 shrink-0 rounded-sm border object-cover shadow-xs"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <SheetTitle className="text-xl leading-tight">
                      {activeCountry.nameEs}
                    </SheetTitle>
                    <SheetDescription className="flex flex-wrap items-center gap-2 text-xs">
                      <span>{CONTINENT_LABELS[activeCountry.continent]}</span>
                      <span>·</span>
                      <span>ISO {activeCountry.isoCode}</span>
                    </SheetDescription>
                  </div>
                </div>

                {/* Indicadores rápidos del país */}
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={activeCountry.isUnlocked ? "default" : "secondary"}
                    className={
                      activeCountry.isUnlocked
                        ? "bg-emerald-600 text-white hover:bg-emerald-600 dark:bg-emerald-500 dark:text-slate-950"
                        : undefined
                    }
                  >
                    {activeCountry.isUnlocked
                      ? "Desbloqueado"
                      : "Pendiente por descubrir"}
                  </Badge>

                  <Badge variant="outline" className="gap-1">
                    <Utensils className="h-3 w-3" />
                    {activeCountry.visitCount}{" "}
                    {activeCountry.visitCount === 1 ? "platillo" : "platillos"}
                  </Badge>

                  {activeCountry.avgRating !== null ? (
                    <Badge variant="outline" className="gap-1">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {activeCountry.avgRating.toFixed(1)} promedio
                    </Badge>
                  ) : null}
                </div>

                <Button type="button" onClick={onAddLog} className="w-full">
                  <Plus className="mr-2 h-4 w-4" />
                  Registrar platillo en {activeCountry.nameEs}
                </Button>
              </SheetHeader>

              {/* Contenido desplazable de la bitácora */}
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                {isLoading ? (
                  <div className="space-y-3" aria-label="Cargando bitácora">
                    <Skeleton className="h-28 w-full rounded-xl" />
                    <Skeleton className="h-28 w-full rounded-xl" />
                  </div>
                ) : errorMessage ? (
                  <div className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
                    <p className="text-destructive">{errorMessage}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onRetry}
                    >
                      <RefreshCw className="mr-2 h-3.5 w-3.5" />
                      Reintentar
                    </Button>
                  </div>
                ) : logs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/20 px-5 py-10 text-center">
                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <Utensils className="h-5 w-5" />
                    </div>
                    <p className="font-medium">
                      Aún no han probado comida de {activeCountry.nameEs}
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                      Registra el primer platillo (en restaurante o cocinado en
                      casa) para desbloquear este país en el mapa.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold">
                        Bitácora gastronómica ({logs.length})
                      </h3>
                      {activeCountry.lastEatenAt ? (
                        <span className="text-xs text-muted-foreground">
                          Última vez: {formatIsoDateEs(activeCountry.lastEatenAt)}
                        </span>
                      ) : null}
                    </div>

                    {logs.map((log) => (
                      <article
                        key={log.id}
                        className="space-y-2.5 rounded-xl border bg-card p-4 shadow-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <h4 className="font-semibold leading-snug break-words">
                              {log.dishName}
                            </h4>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                {formatIsoDateEs(log.eatenAt)}
                              </span>

                              <Badge
                                variant="secondary"
                                className="h-5 gap-1 px-2 text-[11px]"
                              >
                                {log.isHomemade ? (
                                  <>
                                    <Home className="h-3 w-3" />
                                    Hecho en casa
                                  </>
                                ) : (
                                  <>
                                    <MapPin className="h-3 w-3" />
                                    Restaurante / lugar
                                  </>
                                )}
                              </Badge>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => onEditLog(log)}
                              aria-label={`Editar ${log.dishName}`}
                              title="Editar"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setDeleteTarget(log)}
                              aria-label={`Eliminar ${log.dishName}`}
                              title="Eliminar"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>

                        {log.venueName ? (
                          <p className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {log.isHomemade ? "Referencia:" : "Lugar:"}
                            </span>{" "}
                            {log.venueName}
                          </p>
                        ) : null}

                        {log.sharedRating !== null ? (
                          <div className="flex items-center gap-2">
                            <StarRatingDisplay
                              rating={log.sharedRating}
                              size="sm"
                            />
                            <span className="text-xs text-muted-foreground">
                              {log.sharedRating} / 5
                            </span>
                          </div>
                        ) : null}

                        {log.notes ? (
                          <p className="text-sm whitespace-pre-line text-muted-foreground">
                            {log.notes}
                          </p>
                        ) : null}

                        <Separator />

                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <UserAvatar
                            name={log.creator.displayName}
                            size="sm"
                            className="h-5 w-5 text-[10px]"
                          />
                          <span>Registrado por {log.creator.displayName}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Confirmación de borrado de un registro */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !isDeleting) {
            setDeleteTarget(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Eliminar experiencia</DialogTitle>
            <DialogDescription>
              ¿Seguro que deseas eliminar{" "}
              <span className="font-medium text-foreground">
                {deleteTarget?.dishName}
              </span>
              ? Si es el único platillo registrado en{" "}
              {activeCountry?.nameEs ?? "este país"}, volverá a marcarse como
              pendiente en el mapa.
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
    </>
  );
}
"use client";

import {
  BookOpen,
  CalendarCheck,
  ExternalLink,
  Film,
  Gamepad2,
  Loader2,
  MessageSquarePlus,
  Music,
  Pencil,
  Sparkles,
  Trash2,
  Tv,
} from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateMediaStatusAction } from "@/app/(dashboard)/media/actions";
import { UserAvatar } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import {
  MEDIA_CATEGORY_LABELS,
  MEDIA_STATUS_LABELS,
  MEDIA_STATUSES,
  type MediaCategory,
  type MediaItemWithDetails,
  type MediaStatus,
} from "@/types";
import { StarRatingDisplay } from "./star-rating";

interface MediaCardProps {
  item: MediaItemWithDetails;
  currentUserId: string;
  onEdit: (item: MediaItemWithDetails) => void;
  onReview: (item: MediaItemWithDetails) => void;
  onDelete: (item: MediaItemWithDetails) => void;
}

const CATEGORY_ICONS: Record<MediaCategory, typeof Film> = {
  movie: Film,
  series: Tv,
  book: BookOpen,
  music: Music,
  game: Gamepad2,
  other: Sparkles,
};

const STATUS_STYLES: Record<MediaStatus, string> = {
  pending:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  in_progress:
    "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  completed:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
};

function formatShortDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function MediaCard({
  item,
  currentUserId,
  onEdit,
  onReview,
  onDelete,
}: MediaCardProps) {
  const [failedCoverUrl, setFailedCoverUrl] = useState<string | null>(null);
  const [isUpdatingStatus, startStatusTransition] = useTransition();

  const CategoryIcon = CATEGORY_ICONS[item.category];
  const myReview = item.reviews.find(
    (review) => review.userId === currentUserId
  );
  const showCover = Boolean(item.coverUrl && failedCoverUrl !== item.coverUrl);

  function handleStatusChange(nextStatus: MediaStatus) {
    if (nextStatus === item.status) {
      return;
    }

    startStatusTransition(async () => {
      const result = await updateMediaStatusAction({
        id: item.id,
        status: nextStatus,
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(
        `Estado actualizado a "${MEDIA_STATUS_LABELS[nextStatus]}".`
      );
    });
  }

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="secondary" className="gap-1.5">
            <CategoryIcon className="h-3.5 w-3.5" />
            <span>{MEDIA_CATEGORY_LABELS[item.category]}</span>
          </Badge>

          {/* Selector rápido de estado sincronizado con completedAt en servidor */}
          <div className="relative inline-flex items-center">
            {isUpdatingStatus ? (
              <Loader2 className="pointer-events-none absolute left-2 h-3.5 w-3.5 animate-spin opacity-70" />
            ) : null}
            <select
              aria-label={`Cambiar estado de ${item.title}`}
              value={item.status}
              disabled={isUpdatingStatus}
              onChange={(event) =>
                handleStatusChange(event.target.value as MediaStatus)
              }
              className={cn(
                "h-7 cursor-pointer rounded-full border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                isUpdatingStatus ? "pl-7 pr-2.5" : "px-2.5",
                STATUS_STYLES[item.status]
              )}
            >
              {MEDIA_STATUSES.map((statusOption) => (
                <option
                  key={statusOption}
                  value={statusOption}
                  className="bg-background text-foreground"
                >
                  {MEDIA_STATUS_LABELS[statusOption]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-start gap-3">
          {showCover && item.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.coverUrl}
              alt={`Portada de ${item.title}`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setFailedCoverUrl(item.coverUrl)}
              className="h-20 w-14 shrink-0 rounded-md border bg-muted object-cover"
            />
          ) : null}

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <CardTitle className="text-base leading-snug break-words">
                {item.title}
              </CardTitle>

              {item.externalUrl ? (
                <a
                  href={item.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir enlace externo de ${item.title}`}
                  title="Abrir enlace externo"
                  className="mt-0.5 shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <UserAvatar name={item.proposer.displayName} size="sm" className="h-5 w-5 text-[10px]" />
                <span>Propuesto por {item.proposer.displayName}</span>
              </span>

              {item.completedAt ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                  <CalendarCheck className="h-3.5 w-3.5" />
                  <span>{formatShortDate(item.completedAt)}</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-3 pb-3">
        {item.notes ? (
          <p className="text-sm whitespace-pre-line text-muted-foreground">
            {item.notes}
          </p>
        ) : null}

        {/* Reseñas individuales de cada usuario (sin sobrescribirse entre sí) */}
        {item.reviews.length > 0 ? (
          <div className="space-y-2 pt-1">
            {item.reviews.map((review) => {
              const isMine = review.userId === currentUserId;

              return (
                <div
                  key={review.id}
                  className={cn(
                    "space-y-1 rounded-lg border p-2.5 text-sm",
                    isMine ? "border-primary/25 bg-primary/5" : "bg-muted/40"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <UserAvatar
                        name={review.author.displayName}
                        size="sm"
                        className="h-5 w-5 text-[10px]"
                      />
                      <span className="truncate text-xs font-medium">
                        {isMine
                          ? `${review.author.displayName} (Tú)`
                          : review.author.displayName}
                      </span>
                    </div>
                    <StarRatingDisplay rating={review.rating} size="sm" />
                  </div>
                  {review.comment ? (
                    <p className="text-xs whitespace-pre-line text-muted-foreground">
                      {review.comment}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </CardContent>

      <Separator />

      <CardFooter className="flex items-center justify-between gap-2 pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onReview(item)}
        >
          <MessageSquarePlus className="mr-1.5 h-3.5 w-3.5" />
          {myReview ? "Editar mi reseña" : "Calificar"}
        </Button>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onEdit(item)}
            aria-label={`Editar ${item.title}`}
            title="Editar"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onDelete(item)}
            aria-label={`Eliminar ${item.title}`}
            title="Eliminar"
            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
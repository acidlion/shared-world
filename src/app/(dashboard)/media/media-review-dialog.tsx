"use client";

import { Loader2, Save, Trash2 } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import {
  deleteMyReviewAction,
  upsertMediaReviewAction,
} from "@/app/(dashboard)/media/actions";
import { UserAvatar } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import type { MediaItemWithDetails, MediaReviewWithAuthor } from "@/types";
import { StarRatingDisplay, StarRatingInput } from "./star-rating";

interface MediaReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: MediaItemWithDetails | null;
  currentUserId: string;
}

interface MediaReviewFormBodyProps {
  item: MediaItemWithDetails;
  myReview: MediaReviewWithAuthor | null;
  partnerReview: MediaReviewWithAuthor | null;
  onClose: () => void;
}

function MediaReviewFormBody({
  item,
  myReview,
  partnerReview,
  onClose,
}: MediaReviewFormBodyProps) {
  const [rating, setRating] = useState<number>(myReview?.rating ?? 5);
  const [comment, setComment] = useState<string>(myReview?.comment ?? "");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      const result = await upsertMediaReviewAction({
        mediaItemId: item.id,
        rating,
        comment,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        toast.error(result.error);
        return;
      }

      toast.success("Tu reseña se guardó correctamente.");
      onClose();
    });
  }

  function handleDelete() {
    setErrorMessage(null);

    startTransition(async () => {
      const result = await deleteMyReviewAction(item.id);

      if (!result.ok) {
        setErrorMessage(result.error);
        toast.error(result.error);
        return;
      }

      toast.success("Tu reseña fue eliminada.");
      onClose();
    });
  }

  return (
    <div className="space-y-4">
      {partnerReview ? (
        <>
          <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserAvatar name={partnerReview.author.displayName} size="sm" />
                <span className="text-sm font-medium">
                  Opinión de {partnerReview.author.displayName}
                </span>
              </div>
              <StarRatingDisplay rating={partnerReview.rating} />
            </div>
            {partnerReview.comment ? (
              <p className="text-sm text-muted-foreground">
                {partnerReview.comment}
              </p>
            ) : (
              <p className="text-xs italic text-muted-foreground">
                Sin comentario escrito.
              </p>
            )}
          </div>
          <Separator />
        </>
      ) : null}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="space-y-2">
          <Label>Tu calificación</Label>
          <div>
            <StarRatingInput
              value={rating}
              onChange={setRating}
              disabled={isPending}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="review-comment">Tu reseña (opcional)</Label>
          <Textarea
            id="review-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="¿Qué te pareció? Tu comentario se guarda separado del de tu compañero."
            rows={4}
            maxLength={1500}
            disabled={isPending}
          />
        </div>

        {errorMessage ? (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage}
          </p>
        ) : null}

        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <div>
            {myReview ? (
              <Button
                type="button"
                variant="ghost"
                onClick={handleDelete}
                disabled={isPending}
                className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive sm:w-auto"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Eliminar mi reseña
              </Button>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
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
                  {myReview ? "Actualizar reseña" : "Guardar reseña"}
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </form>
    </div>
  );
}

/**
 * Modal de calificación y reseña personal (aislada por usuario autenticado).
 */
export function MediaReviewDialog({
  open,
  onOpenChange,
  item,
  currentUserId,
}: MediaReviewDialogProps) {
  const myReview =
    item?.reviews.find((review) => review.userId === currentUserId) ?? null;
  const partnerReview =
    item?.reviews.find((review) => review.userId !== currentUserId) ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {myReview ? "Editar mi reseña" : "Calificar y reseñar"}
          </DialogTitle>
          <DialogDescription>
            {item ? item.title : ""} — Tu calificación es independiente y nunca
            sobrescribe la de tu compañero.
          </DialogDescription>
        </DialogHeader>

        {open && item ? (
          <MediaReviewFormBody
            key={`${item.id}-${myReview?.updatedAt.toString() ?? "new"}`}
            item={item}
            myReview={myReview}
            partnerReview={partnerReview}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
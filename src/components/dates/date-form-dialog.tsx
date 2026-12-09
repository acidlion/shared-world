"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createDateIdeaAction,
  updateDateIdeaAction,
} from "@/app/(dashboard)/dates/actions";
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
import type { DateIdeaWithCreator } from "@/types";

interface DateFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingDate: DateIdeaWithCreator | null;
  onSuccess: () => void;
}

interface DateFormFieldsProps {
  editingDate: DateIdeaWithCreator | null;
  onCancel: () => void;
  onSuccess: () => void;
}

function DateFormFields({
  editingDate,
  onCancel,
  onSuccess,
}: DateFormFieldsProps) {
  const isEditing = editingDate !== null;

  const [title, setTitle] = useState(editingDate?.title ?? "");
  const [location, setLocation] = useState(editingDate?.location ?? "");
  const [description, setDescription] = useState(
    editingDate?.description ?? ""
  );
  const [completedOn, setCompletedOn] = useState(
    editingDate?.completedOn ?? ""
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setFieldErrors({});

    try {
      const result = isEditing
        ? await updateDateIdeaAction({
            id: editingDate.id,
            title,
            location,
            description: description.trim().length > 0 ? description : null,
            ...(editingDate.status === "completed" && completedOn
              ? { completedOn }
              : {}),
          })
        : await createDateIdeaAction({
            title,
            location,
            description: description.trim().length > 0 ? description : null,
          });

      if (!result.ok) {
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        toast.error(result.error);
        return;
      }

      toast.success(
        isEditing
          ? "Cita actualizada correctamente."
          : "Nueva cita agregada a las propuestas."
      );
      onSuccess();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="date-title">Título</Label>
        <Input
          id="date-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Ej. Picnic al atardecer"
          maxLength={120}
          required
          disabled={isSubmitting}
        />
        {fieldErrors.title?.[0] ? (
          <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="date-location">Lugar</Label>
        <Input
          id="date-location"
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          placeholder="Ej. Parque del Arte, Cholula..."
          maxLength={160}
          required
          disabled={isSubmitting}
        />
        {fieldErrors.location?.[0] ? (
          <p className="text-xs text-destructive">{fieldErrors.location[0]}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="date-description">Descripción (opcional)</Label>
        <Textarea
          id="date-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Ideas, horario sugerido, qué llevar o detalles del plan..."
          rows={3}
          maxLength={1000}
          disabled={isSubmitting}
        />
        {fieldErrors.description?.[0] ? (
          <p className="text-xs text-destructive">
            {fieldErrors.description[0]}
          </p>
        ) : null}
      </div>

      {isEditing && editingDate.status === "completed" ? (
        <div className="space-y-2">
          <Label htmlFor="date-completed-on">Fecha en que se realizó</Label>
          <Input
            id="date-completed-on"
            type="date"
            value={completedOn}
            onChange={(event) => setCompletedOn(event.target.value)}
            required
            disabled={isSubmitting}
          />
          {fieldErrors.completedOn?.[0] ? (
            <p className="text-xs text-destructive">
              {fieldErrors.completedOn[0]}
            </p>
          ) : null}
        </div>
      ) : null}

      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : null}
          {isEditing ? "Guardar cambios" : "Proponer cita"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DateFormDialog({
  open,
  onOpenChange,
  editingDate,
  onSuccess,
}: DateFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editingDate ? "Editar cita" : "Proponer nueva cita"}
          </DialogTitle>
          <DialogDescription>
            {editingDate
              ? "Actualiza los detalles de esta idea."
              : "Guarda una idea con su lugar y notas para elegirla después."}
          </DialogDescription>
        </DialogHeader>

        {open ? (
          <DateFormFields
            key={editingDate?.id ?? "new"}
            editingDate={editingDate}
            onCancel={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
"use client";

import { Star } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface StarRatingDisplayProps {
  rating: number;
  size?: "sm" | "md";
  className?: string;
}

const DISPLAY_SIZES = {
  sm: "h-3.5 w-3.5",
  md: "h-4 w-4",
} as const;

/**
 * Muestra una calificación fija de 1 a 5 estrellas (solo lectura).
 */
export function StarRatingDisplay({
  rating,
  size = "sm",
  className,
}: StarRatingDisplayProps) {
  return (
    <div
      className={cn("inline-flex items-center gap-0.5", className)}
      aria-label={`Calificación de ${rating} de 5 estrellas`}
    >
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          className={cn(
            DISPLAY_SIZES[size],
            value <= rating
              ? "fill-amber-400 text-amber-400"
              : "text-muted-foreground/30"
          )}
        />
      ))}
    </div>
  );
}

interface StarRatingInputProps {
  value: number;
  onChange: (nextValue: number) => void;
  disabled?: boolean;
}

/**
 * Selector táctil de 1 a 5 estrellas con previsualización al pasar el cursor.
 */
export function StarRatingInput({
  value,
  onChange,
  disabled = false,
}: StarRatingInputProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const activeValue = hovered ?? value;

  return (
    <div
      role="radiogroup"
      aria-label="Seleccionar calificación"
      className="inline-flex items-center gap-1"
      onMouseLeave={() => setHovered(null)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= activeValue;

        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={star === value}
            aria-label={`${star} ${star === 1 ? "estrella" : "estrellas"}`}
            disabled={disabled}
            onMouseEnter={() => setHovered(star)}
            onClick={() => onChange(star)}
            className="rounded-md p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
          >
            <Star
              className={cn(
                "h-6 w-6 transition-colors",
                filled
                  ? "fill-amber-400 text-amber-400"
                  : "text-muted-foreground/40 hover:text-amber-300"
              )}
            />
          </button>
        );
      })}
      <span className="ml-2 text-sm font-medium text-muted-foreground">
        {value} / 5
      </span>
    </div>
  );
}
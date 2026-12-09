"use client";

import { geoNaturalEarth1, geoPath } from "d3-geo";
import type { FeatureCollection, Geometry } from "geojson";
import { Flag, Minus, Plus, RotateCcw, Star } from "lucide-react";
import { useMemo, useRef, useState, type PointerEvent } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { Button } from "@/components/ui/button";
import worldAtlasRaw from "@/data/world-countries.json";
import { cn } from "@/lib/utils";
import type { CountryProgress } from "@/types";

interface WorldMapSvgProps {
  countries: CountryProgress[];
  selectedIso: string | null;
  onSelectCountry: (country: CountryProgress) => void;
}

interface CountryGeometryProperties {
  name?: string;
}

interface RenderedCountryPath {
  key: string;
  isoNumeric: string;
  fallbackName: string;
  d: string;
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

interface MapTransform {
  scale: number;
  x: number;
  y: number;
}

interface TooltipState {
  country: CountryProgress;
  x: number;
  y: number;
}

const VIEWBOX_WIDTH = 960;
const VIEWBOX_HEIGHT = 480;
const MIN_SCALE = 1;
const MAX_SCALE = 6;
const DRAG_THRESHOLD_PX = 6;
const ANTARCTICA_NUMERIC_ID = "010";
const FLAG_UNLOCK_THRESHOLD = 4;

const INITIAL_TRANSFORM: MapTransform = { scale: 1, x: 0, y: 0 };

/**
 * Convierte una sola vez el TopoJSON local a rutas SVG proyectadas (Natural Earth).
 * Se excluye la Antártida del lienzo para maximizar el área útil de los demás continentes.
 */
function buildStaticWorldPaths(): RenderedCountryPath[] {
  const topology = worldAtlasRaw as unknown as Topology<{
    countries: GeometryCollection<CountryGeometryProperties>;
  }>;

  const geoJson = feature(
    topology,
    topology.objects.countries
  ) as FeatureCollection<Geometry, CountryGeometryProperties>;

  const visibleFeatures = geoJson.features.filter((item) => {
    const numericId = String(item.id ?? "").padStart(3, "0");
    return numericId !== ANTARCTICA_NUMERIC_ID;
  });

  const filteredCollection: FeatureCollection<
    Geometry,
    CountryGeometryProperties
  > = {
    type: "FeatureCollection",
    features: visibleFeatures,
  };

  const projection = geoNaturalEarth1().fitExtent(
    [
      [12, 12],
      [VIEWBOX_WIDTH - 12, VIEWBOX_HEIGHT - 12],
    ],
    filteredCollection
  );

  const pathGenerator = geoPath(projection);

  return visibleFeatures
    .map((item, index) => {
      const d = pathGenerator(item);
      if (!d) {
        return null;
      }

      const [[x0, y0], [x1, y1]] = pathGenerator.bounds(item);
      const rawId = item.id !== undefined ? String(item.id) : "";
      const isoNumeric = rawId.length > 0 ? rawId.padStart(3, "0") : "";

      return {
        key: isoNumeric || `unknown-${index}`,
        isoNumeric,
        fallbackName: item.properties?.name ?? "Territorio",
        d,
        bounds: {
          x: x0,
          y: y0,
          width: Math.max(1, x1 - x0),
          height: Math.max(1, y1 - y0),
        },
      };
    })
    .filter((entry): entry is RenderedCountryPath => entry !== null);
}

const STATIC_WORLD_PATHS = buildStaticWorldPaths();

/**
 * Restringe el desplazamiento para evitar que el mapa salga del área visible.
 */
function clampTransform(next: MapTransform): MapTransform {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next.scale));
  if (scale === 1) {
    return INITIAL_TRANSFORM;
  }

  const maxOffsetX = (VIEWBOX_WIDTH * (scale - 1)) / 2;
  const maxOffsetY = (VIEWBOX_HEIGHT * (scale - 1)) / 2;

  return {
    scale,
    x: Math.min(maxOffsetX, Math.max(-maxOffsetX, next.x)),
    y: Math.min(maxOffsetY, Math.max(-maxOffsetY, next.y)),
  };
}

/**
 * Devuelve clases de relleno Tailwind según si el país está desbloqueado y cuántas visitas tiene.
 */
function getCountryFillClass(
  country: CountryProgress | undefined,
  isSelected: boolean
): string {
  if (!country) {
    return "fill-muted/60";
  }

  if (country.visitCount >= FLAG_UNLOCK_THRESHOLD) {
    return isSelected ? "brightness-105" : "hover:brightness-110";
  }

  if (isSelected) {
    return country.isUnlocked
      ? "fill-emerald-600 dark:fill-emerald-400"
      : "fill-primary/70";
  }

  if (!country.isUnlocked) {
    return "fill-muted-foreground/20 hover:fill-primary/40 dark:fill-muted-foreground/25 dark:hover:fill-primary/45";
  }

  if (country.visitCount >= 2) {
    return "fill-emerald-600 hover:fill-emerald-500 dark:fill-emerald-500 dark:hover:fill-emerald-400";
  }

  return "fill-emerald-500 hover:fill-emerald-400 dark:fill-emerald-600 dark:hover:fill-emerald-500";
}

export function WorldMapSvg({
  countries,
  selectedIso,
  onSelectCountry,
}: WorldMapSvgProps) {
  const [transform, setTransform] = useState<MapTransform>(INITIAL_TRANSFORM);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragOriginRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  // Índice rápido por código ISO numérico de 3 dígitos (coincide con TopoJSON)
  const countryByNumeric = useMemo(() => {
    const map = new Map<string, CountryProgress>();
    for (const country of countries) {
      map.set(country.isoNumeric.padStart(3, "0"), country);
    }
    return map;
  }, [countries]);

  const flagPatterns = useMemo(() => {
    const patterns: Array<{
      id: string;
      flagPath: string;
      bounds: RenderedCountryPath["bounds"];
    }> = [];

    for (const entry of STATIC_WORLD_PATHS) {
      if (!entry.isoNumeric) {
        continue;
      }

      const country = countryByNumeric.get(entry.isoNumeric);
      if (!country || country.visitCount < FLAG_UNLOCK_THRESHOLD) {
        continue;
      }

      patterns.push({
        id: `country-flag-${entry.key}`,
        flagPath: country.flagPath,
        bounds: entry.bounds,
      });
    }

    return patterns;
  }, [countryByNumeric]);

  function zoomBy(factor: number) {
    setTransform((prev) =>
      clampTransform({
        scale: prev.scale * factor,
        x: prev.x * factor,
        y: prev.y * factor,
      })
    );
  }

  function resetZoom() {
    setTransform(INITIAL_TRANSFORM);
  }

  function handlePointerDown(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || transform.scale <= 1) {
      return;
    }

    dragOriginRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: transform.x,
      startY: transform.y,
      moved: false,
    };
  }

  function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
    const drag = dragOriginRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    const dx = event.clientX - drag.startClientX;
    const dy = event.clientY - drag.startClientY;

    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
      return;
    }

    if (!drag.moved) {
      drag.moved = true;
      setIsDragging(true);
      setTooltip(null);
      event.currentTarget.setPointerCapture(event.pointerId);
    }

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      return;
    }

    // Escala el movimiento en píxeles de pantalla al sistema de coordenadas del viewBox
    const svgDx = (dx / rect.width) * VIEWBOX_WIDTH;
    const svgDy = (dy / rect.height) * VIEWBOX_HEIGHT;

    setTransform((prev) =>
      clampTransform({
        scale: prev.scale,
        x: drag.startX + svgDx,
        y: drag.startY + svgDy,
      })
    );
  }

  function handlePointerUpOrCancel(event: PointerEvent<SVGSVGElement>) {
    const drag = dragOriginRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    if (drag.moved) {
      suppressNextClickRef.current = true;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    }

    dragOriginRef.current = null;
    setIsDragging(false);
  }

  function handleCountryHover(
    country: CountryProgress,
    event: PointerEvent<SVGPathElement>
  ) {
    if (event.pointerType === "touch" || isDragging) {
      return;
    }

    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }

    setTooltip({
      country,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
  }

  function handleCountryClick(country: CountryProgress) {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    onSelectCountry(country);
  }

  const svgTransform = `translate(${VIEWBOX_WIDTH / 2 + transform.x} ${VIEWBOX_HEIGHT / 2 + transform.y}) scale(${transform.scale}) translate(${-VIEWBOX_WIDTH / 2} ${-VIEWBOX_HEIGHT / 2})`;

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-xl border bg-sky-50/70 shadow-xs dark:bg-slate-950/60"
        onPointerLeave={() => setTooltip(null)}
      >
        {/* Controles de zoom accesibles en móvil y escritorio */}
        <div className="absolute top-3 right-3 z-10 flex flex-col gap-1 rounded-lg border bg-background/90 p-1 shadow-xs backdrop-blur">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => zoomBy(1.4)}
            disabled={transform.scale >= MAX_SCALE}
            aria-label="Acercar mapa"
            title="Acercar"
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => zoomBy(1 / 1.4)}
            disabled={transform.scale <= MIN_SCALE}
            aria-label="Alejar mapa"
            title="Alejar"
          >
            <Minus className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={resetZoom}
            disabled={transform.scale === 1}
            aria-label="Restablecer vista del mapa"
            title="Restablecer vista"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        </div>

        <svg
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          role="img"
          aria-label="Mapa mundial gastronómico interactivo"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          className={cn(
            "block h-auto w-full select-none",
            transform.scale > 1
              ? isDragging
                ? "cursor-grabbing touch-none"
                : "cursor-grab touch-none"
              : "cursor-default"
          )}
        >
          <defs>
            {flagPatterns.map((pattern) => (
              <pattern
                key={pattern.id}
                id={pattern.id}
                patternUnits="userSpaceOnUse"
                x={pattern.bounds.x}
                y={pattern.bounds.y}
                width={pattern.bounds.width}
                height={pattern.bounds.height}
              >
                <rect
                  width={pattern.bounds.width}
                  height={pattern.bounds.height}
                  className="fill-emerald-700 dark:fill-emerald-400"
                />
                <image
                  href={pattern.flagPath}
                  x={0}
                  y={0}
                  width={pattern.bounds.width}
                  height={pattern.bounds.height}
                  preserveAspectRatio="xMidYMid slice"
                />
              </pattern>
            ))}
          </defs>
          <g transform={svgTransform}>
            {STATIC_WORLD_PATHS.map((entry) => {
              const country = entry.isoNumeric
                ? countryByNumeric.get(entry.isoNumeric)
                : undefined;
              const isSelected = Boolean(
                country && selectedIso === country.isoCode
              );
              const hasFlagFill = Boolean(
                country && country.visitCount >= FLAG_UNLOCK_THRESHOLD
              );
              const fillClass = getCountryFillClass(country, isSelected);

              return (
                <path
                  key={entry.key}
                  d={entry.d}
                  fill={
                    hasFlagFill ? `url(#country-flag-${entry.key})` : undefined
                  }
                  role={country ? "button" : undefined}
                  tabIndex={country ? 0 : undefined}
                  aria-label={
                    country
                      ? `${country.nameEs}${
                          country.isUnlocked
                            ? `, desbloqueado con ${country.visitCount} ${
                                country.visitCount === 1
                                  ? "experiencia"
                                  : "experiencias"
                              }`
                            : ", pendiente por descubrir"
                        }`
                      : entry.fallbackName
                  }
                  onClick={() => {
                    if (country) {
                      handleCountryClick(country);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (
                      country &&
                      (event.key === "Enter" || event.key === " ")
                    ) {
                      event.preventDefault();
                      onSelectCountry(country);
                    }
                  }}
                  onPointerMove={(event) => {
                    if (country) {
                      handleCountryHover(country, event);
                    }
                  }}
                  onPointerLeave={() => setTooltip(null)}
                  strokeWidth={
                    isSelected
                      ? 1.3 / transform.scale
                      : 0.55 / transform.scale
                  }
                  className={cn(
                    "transition-colors duration-150 outline-none focus-visible:stroke-primary",
                    country
                      ? hasFlagFill
                        ? "cursor-pointer stroke-slate-700/45 dark:stroke-slate-900"
                        : "cursor-pointer stroke-background/90 dark:stroke-slate-900"
                      : "pointer-events-none stroke-background/50 dark:stroke-slate-900/70",
                    isSelected && "stroke-foreground dark:stroke-white",
                    fillClass
                  )}
                />
              );
            })}
          </g>
        </svg>

        {/* Tooltip flotante con bandera SVG local (solo en puntero de escritorio) */}
        {tooltip ? (
          <div
            style={{
              left: tooltip.x,
              top: tooltip.y,
            }}
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
          >
            <div className="flex items-center gap-2 whitespace-nowrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={tooltip.country.flagPath}
                alt={`Bandera de ${tooltip.country.nameEs}`}
                className="h-3.5 w-5 rounded-[2px] border object-cover"
              />
              <span className="font-semibold">{tooltip.country.nameEs}</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground whitespace-nowrap">
              {tooltip.country.isUnlocked ? (
                <>
                  <span className="font-medium text-emerald-600 dark:text-emerald-400">
                    {tooltip.country.visitCount}{" "}
                    {tooltip.country.visitCount === 1 ? "platillo" : "platillos"}
                  </span>
                  {tooltip.country.avgRating !== null ? (
                    <span className="inline-flex items-center gap-0.5">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {tooltip.country.avgRating.toFixed(1)}
                    </span>
                  ) : null}
                </>
              ) : (
                <span>Sin probar todavía</span>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* Leyenda de colores y pista de interacción */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs border bg-muted-foreground/20" />
            Sin probar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-emerald-500" />1 platillo
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-emerald-600" />2–3 platillos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Flag className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            4+ platillos (bandera)
          </span>
        </div>

        <span>
          {transform.scale > 1
            ? `Zoom ${transform.scale.toFixed(1)}x · Arrastra para explorar`
            : "Toca un país para ver o agregar platillos"}
        </span>
      </div>
    </div>
  );
}
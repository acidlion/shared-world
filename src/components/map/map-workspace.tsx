"use client";

import {
  ChevronDown,
  ChevronUp,
  Globe,
  RotateCcw,
  Search,
  Star,
  Utensils,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { getCountryDetailAction } from "@/app/(dashboard)/map/actions";
import { EmptyState, PageHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  CONTINENT_CODES,
  CONTINENT_LABELS,
  type ContinentCode,
  type CountryDetail,
  type CountryProgress,
} from "@/types";
import { CountryDetailSheet } from "./country-detail-sheet";
import { GastronomyLogDialog } from "./gastronomy-log-dialog";
import { WorldMapSvg } from "./world-map-svg";

interface MapWorkspaceProps {
  countries: CountryProgress[];
}

type UnlockFilter = "all" | "unlocked" | "locked";

const INITIAL_VISIBLE_COUNTRIES = 24;

const FILTER_SELECT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

/**
 * Normaliza texto en español eliminando tildes para búsquedas rápidas.
 */
function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function MapWorkspace({ countries }: MapWorkspaceProps) {
  // Filtros del directorio de países
  const [search, setSearch] = useState("");
  const [continentFilter, setContinentFilter] = useState<ContinentCode | "all">(
    "all"
  );
  const [unlockFilter, setUnlockFilter] = useState<UnlockFilter>("all");
  const [showAllCountries, setShowAllCountries] = useState(false);

  // Estado del país seleccionado, panel lateral y modal de alta/edición
  const [selectedIso, setSelectedIso] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeDetail, setActiveDetail] = useState<CountryDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [logDialogOpen, setLogDialogOpen] = useState(false);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);

  // Evita condiciones de carrera si el usuario selecciona otro país antes de que responda el anterior
  const detailRequestIdRef = useRef(0);

  const selectedCountry = useMemo(
    () =>
      selectedIso
        ? (countries.find((country) => country.isoCode === selectedIso) ?? null)
        : null,
    [countries, selectedIso]
  );

  const editingLog = useMemo(() => {
    if (!editingLogId || !activeDetail) {
      return null;
    }
    return activeDetail.logs.find((log) => log.id === editingLogId) ?? null;
  }, [activeDetail, editingLogId]);

  // Indicadores globales derivados del progreso real
  const summary = useMemo(() => {
    let unlocked = 0;
    let totalLogs = 0;

    for (const country of countries) {
      if (country.isUnlocked) {
        unlocked += 1;
      }
      totalLogs += country.visitCount;
    }

    const total = countries.length;
    const percent =
      total > 0 ? Math.round((unlocked / total) * 10000) / 100 : 0;

    return { total, unlocked, totalLogs, percent };
  }, [countries]);

  // Directorio filtrado (desbloqueados primero cuando se muestra el listado general)
  const filteredCountries = useMemo(() => {
    const query = normalizeText(search.trim());

    const matches = countries.filter((country) => {
      if (
        continentFilter !== "all" &&
        country.continent !== continentFilter
      ) {
        return false;
      }

      if (unlockFilter === "unlocked" && !country.isUnlocked) {
        return false;
      }

      if (unlockFilter === "locked" && country.isUnlocked) {
        return false;
      }

      if (query.length > 0) {
        const normalizedName = normalizeText(country.nameEs);
        const normalizedIso = country.isoCode.toLowerCase();
        if (!normalizedName.includes(query) && !normalizedIso.includes(query)) {
          return false;
        }
      }

      return true;
    });

    return [...matches].sort((a, b) => {
      if (a.isUnlocked !== b.isUnlocked) {
        return a.isUnlocked ? -1 : 1;
      }
      return a.nameEs.localeCompare(b.nameEs, "es");
    });
  }, [countries, search, continentFilter, unlockFilter]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    continentFilter !== "all" ||
    unlockFilter !== "all";

  const visibleCountries =
    showAllCountries || hasActiveFilters
      ? filteredCountries
      : filteredCountries.slice(0, INITIAL_VISIBLE_COUNTRIES);

  async function loadCountryDetail(isoCode: string) {
    const requestId = ++detailRequestIdRef.current;
    setIsLoadingDetail(true);
    setDetailError(null);

    const result = await getCountryDetailAction(isoCode);
    if (requestId !== detailRequestIdRef.current) {
      return;
    }

    setIsLoadingDetail(false);

    if (!result.ok) {
      setDetailError(result.error);
      toast.error(result.error);
      return;
    }

    setActiveDetail(result.data);
  }

  function handleSelectCountry(country: CountryProgress) {
    setSelectedIso(country.isoCode);
    setSheetOpen(true);
    setActiveDetail((previous) =>
      previous?.country.isoCode === country.isoCode ? previous : null
    );
    void loadCountryDetail(country.isoCode);
  }

  function handleRefreshSelectedCountry() {
    if (!selectedIso) {
      return;
    }
    void loadCountryDetail(selectedIso);
  }

  function resetFilters() {
    setSearch("");
    setContinentFilter("all");
    setUnlockFilter("all");
    setShowAllCountries(false);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mapa gastronómico"
        description="Toca cualquier país en el mapa o búscalo abajo para explorar y registrar platillos juntos."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1.5 px-3 py-1 text-xs">
              <Globe className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                {summary.unlocked} / {summary.total} ({summary.percent}%)
              </span>
            </Badge>
            <Badge variant="outline" className="gap-1.5 px-3 py-1 text-xs">
              <Utensils className="h-3.5 w-3.5" />
              <span>
                {summary.totalLogs}{" "}
                {summary.totalLogs === 1 ? "platillo" : "platillos"}
              </span>
            </Badge>
          </div>
        }
      />

      {/* Lienzo interactivo SVG con zoom, arrastre y tooltips */}
      <WorldMapSvg
        countries={countries}
        selectedIso={sheetOpen ? selectedIso : null}
        onSelectCountry={handleSelectCountry}
      />

      {/* Directorio filtrable de países (ideal para móvil e islas pequeñas) */}
      <section aria-label="Directorio de países" className="space-y-4">
        <div className="space-y-3 rounded-xl border bg-card p-4 shadow-xs">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar país o código (ej. Japón, MX)..."
                aria-label="Buscar país"
                className="pl-9"
              />
            </div>

            <select
              aria-label="Filtrar por continente"
              value={continentFilter}
              onChange={(event) =>
                setContinentFilter(event.target.value as ContinentCode | "all")
              }
              className={FILTER_SELECT_CLASS}
            >
              <option value="all">Todos los continentes</option>
              {CONTINENT_CODES.map((code) => (
                <option key={code} value={code}>
                  {CONTINENT_LABELS[code]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por estado en el mapa"
              value={unlockFilter}
              onChange={(event) =>
                setUnlockFilter(event.target.value as UnlockFilter)
              }
              className={FILTER_SELECT_CLASS}
            >
              <option value="all">Todos los países</option>
              <option value="unlocked">Solo desbloqueados</option>
              <option value="locked">Pendientes por descubrir</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Mostrando{" "}
              <strong className="font-medium text-foreground">
                {visibleCountries.length}
              </strong>{" "}
              de {filteredCountries.length}{" "}
              {filteredCountries.length === 1 ? "país" : "países"}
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

        {filteredCountries.length === 0 ? (
          <EmptyState
            icon={<Search className="h-6 w-6" />}
            title="No encontramos países con esos filtros"
            description="Prueba con otro nombre o limpia los filtros para ver todo el catálogo."
            action={
              <Button type="button" variant="outline" onClick={resetFilters}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Limpiar filtros
              </Button>
            }
          />
        ) : (
          <>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleCountries.map((country) => (
                <button
                  key={country.isoCode}
                  type="button"
                  onClick={() => handleSelectCountry(country)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    country.isUnlocked &&
                      "border-emerald-500/35 bg-emerald-500/5 hover:border-emerald-500/60"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={country.flagPath}
                      alt={`Bandera de ${country.nameEs}`}
                      loading="lazy"
                      className="h-6 w-9 shrink-0 rounded-[3px] border object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {country.nameEs}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {CONTINENT_LABELS[country.continent]}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-0.5 text-xs">
                    {country.isUnlocked ? (
                      <>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {country.visitCount}{" "}
                          {country.visitCount === 1 ? "platillo" : "platillos"}
                        </span>
                        {country.avgRating !== null ? (
                          <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {country.avgRating.toFixed(1)}
                          </span>
                        ) : null}
                      </>
                    ) : (
                      <span className="text-muted-foreground">Sin probar</span>
                    )}
                  </div>
                </button>
              ))}
            </div>

            {!hasActiveFilters &&
            filteredCountries.length > INITIAL_VISIBLE_COUNTRIES ? (
              <div className="flex justify-center pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAllCountries((prev) => !prev)}
                >
                  {showAllCountries ? (
                    <>
                      <ChevronUp className="mr-2 h-4 w-4" />
                      Mostrar menos
                    </>
                  ) : (
                    <>
                      <ChevronDown className="mr-2 h-4 w-4" />
                      Ver todos los países ({filteredCountries.length})
                    </>
                  )}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* Panel lateral con el historial del país */}
      <CountryDetailSheet
        open={sheetOpen && selectedCountry !== null}
        onOpenChange={(nextOpen) => {
          setSheetOpen(nextOpen);
        }}
        country={selectedCountry}
        detail={activeDetail}
        isLoading={isLoadingDetail}
        errorMessage={detailError}
        onRetry={handleRefreshSelectedCountry}
        onAddLog={() => {
          setEditingLogId(null);
          setLogDialogOpen(true);
        }}
        onEditLog={(log) => {
          setEditingLogId(log.id);
          setLogDialogOpen(true);
        }}
        onDeletedLog={handleRefreshSelectedCountry}
      />

      {/* Modal de creación y edición de platillo */}
      <GastronomyLogDialog
        open={logDialogOpen}
        onOpenChange={(nextOpen) => {
          setLogDialogOpen(nextOpen);
          if (!nextOpen) {
            setEditingLogId(null);
          }
        }}
        country={selectedCountry}
        log={editingLog}
        onSaved={handleRefreshSelectedCountry}
      />
    </div>
  );
}
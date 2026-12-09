import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Film,
  Gamepad2,
  Globe,
  Music,
  Sparkles,
  Tv,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getAuthorizedUser } from "@/lib/auth/supabase-server";
import { userRepo } from "@/repositories";
import { statsService } from "@/services";
import {
  CONTINENT_LABELS,
  MEDIA_CATEGORY_LABELS,
  type MediaCategory,
} from "@/types";

const CATEGORY_ICONS: Record<MediaCategory, typeof Film> = {
  movie: Film,
  series: Tv,
  book: BookOpen,
  music: Music,
  game: Gamepad2,
  other: Sparkles,
};

export default async function DashboardHomePage() {
  const authUser = await getAuthorizedUser();

  if (!authUser) {
    redirect("/login");
  }

  const [profile, stats] = await Promise.all([
    userRepo.findById(authUser.id),
    statsService.getDashboardStats(),
  ]);

  const displayName =
    profile?.displayName ?? authUser.email?.split("@")[0] ?? "Usuario";

  const activeContinents = stats.countries.byContinent.filter(
    (entry) => entry.totalCountries > 0
  );

  const mediaCompletionPercent =
    stats.media.total > 0
      ? Math.round((stats.media.completed / stats.media.total) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hola, ${displayName}`}
        description="Resumen de nuestra lista compartida y progreso gastronómico mundial."
      />

      {/* Accesos rápidos a los dos módulos principales */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/media"
          className="group flex items-center justify-between rounded-xl border bg-card p-5 shadow-xs transition-colors hover:border-primary/40 hover:bg-accent/40"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Film className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold">Lista compartida</p>
              <p className="text-sm text-muted-foreground">
                Películas, series, libros y música
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
        </Link>

        <Link
          href="/map"
          className="group flex items-center justify-between rounded-xl border bg-card p-5 shadow-xs transition-colors hover:border-primary/40 hover:bg-accent/40"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Globe className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold">Mapa gastronómico</p>
              <p className="text-sm text-muted-foreground">
                Países desbloqueados y bitácora de platillos
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
        </Link>
      </div>

      {/* Indicadores clave */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Países desbloqueados
            </CardTitle>
            <Globe className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.countries.unlocked}
              <span className="text-base font-normal text-muted-foreground">
                {" "}
                / {stats.countries.total}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.countries.completionPercent}% del catálogo mundial
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Experiencias culinarias
            </CardTitle>
            <Utensils className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.countries.totalLogs}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Platillos registrados juntos
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pendientes en lista
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.media.pending}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.media.inProgress} en progreso actualmente
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Completados
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.media.completed}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              De {stats.media.total} elementos ({mediaCompletionPercent}%)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Desgloses detallados: geográfico y multimedia */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Progreso por continente</CardTitle>
                <CardDescription>
                  Países desbloqueados sobre el total de cada región.
                </CardDescription>
              </div>
              <Badge variant="secondary">
                {stats.countries.completionPercent}% global
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeContinents.map((entry) => (
              <div key={entry.continent} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">
                    {CONTINENT_LABELS[entry.continent]}
                  </span>
                  <span className="text-muted-foreground">
                    {entry.unlockedCountries} / {entry.totalCountries} (
                    {entry.completionPercent}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${entry.completionPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Lista por categoría</CardTitle>
                <CardDescription>
                  Avance de completados frente al total de cada formato.
                </CardDescription>
              </div>
              <Badge variant="secondary">
                {stats.media.completed} / {stats.media.total}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {stats.media.byCategory.map((entry) => {
              const Icon = CATEGORY_ICONS[entry.category];
              const percent =
                entry.total > 0
                  ? Math.round((entry.completed / entry.total) * 100)
                  : 0;

              return (
                <div key={entry.category} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="inline-flex items-center gap-2 font-medium">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      <span>{MEDIA_CATEGORY_LABELS[entry.category]}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {entry.completed} comp. · {entry.inProgress} en curso ·{" "}
                      {entry.pending} pend.
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
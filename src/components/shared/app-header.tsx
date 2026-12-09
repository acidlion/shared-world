"use client";

import { Globe, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { APP_NAV_ITEMS, isNavItemActive } from "./nav-items";
import { ThemeToggle } from "./theme-toggle";
import { UserAvatar } from "./user-avatar";

interface AppHeaderProps {
  displayName: string;
  email: string;
}

/**
 * Cabecera persistente: compacta en móvil y con navegación completa en escritorio.
 */
export function AppHeader({ displayName, email }: AppHeaderProps) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Globe className="h-4 w-4" />
            </span>
            <span className="text-sm sm:text-base">Shared World</span>
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-1 md:flex"
          >
            {APP_NAV_ITEMS.filter((item) => item.href !== "/profile").map(
              (item) => {
                const Icon = item.icon;
                const active = isNavItemActive(pathname, item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              }
            )}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />

          <Link
            href="/profile"
            title={email}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-2 py-1 text-sm transition-colors hover:bg-accent",
              isNavItemActive(pathname, "/profile")
                ? "border-primary/40 bg-accent"
                : "border-transparent"
            )}
          >
            <UserAvatar name={displayName} size="sm" />
            <span className="hidden max-w-32 truncate font-medium sm:inline">
              {displayName}
            </span>
          </Link>

          <form action="/api/auth/signout" method="post" className="hidden sm:block">
            <Button
              type="submit"
              variant="ghost"
              size="icon"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
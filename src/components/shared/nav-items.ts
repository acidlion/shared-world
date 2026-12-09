import {
  CalendarHeart,
  Film,
  Globe,
  Home,
  User,
  type LucideIcon,
} from "lucide-react";

export type AppRoute = "/" | "/media" | "/map" | "/dates" | "/profile";

export interface AppNavItem {
  href: AppRoute;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}

export const APP_NAV_ITEMS: readonly AppNavItem[] = [
  {
    href: "/",
    label: "Inicio",
    shortLabel: "Inicio",
    icon: Home,
  },
  {
    href: "/media",
    label: "Lista compartida",
    shortLabel: "Lista",
    icon: Film,
  },
  {
    href: "/map",
    label: "Mapa gastronómico",
    shortLabel: "Mapa",
    icon: Globe,
  },
  {
    href: "/dates",
    label: "Citas",
    shortLabel: "Citas",
    icon: CalendarHeart,
  },
  {
    href: "/profile",
    label: "Perfil",
    shortLabel: "Perfil",
    icon: User,
  },
] as const;

/**
 * Determina si una ruta de navegación corresponde a la pantalla actual.
 */
export function isNavItemActive(pathname: string, href: AppRoute): boolean {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Shared World",
    short_name: "Shared World",
    description:
      "Espacio privado compartido para nuestra lista multimedia y mapa gastronómico mundial.",
    start_url: "/",
    display: "standalone",
    background_color: "#1E152A",
    theme_color: "#B16F94",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
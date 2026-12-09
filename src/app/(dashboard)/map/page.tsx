import { Globe } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/shared";

export default function MapPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Mapa gastronómico"
        description="Explora los países que ya han desbloqueado y su historial de platillos."
      />

      <EmptyState
        icon={<Globe className="h-6 w-6" />}
        title="Mapa interactivo listo para la Fase 7"
        description="Aquí renderizaremos el mapamundi SVG con d3-geo, las banderas locales y el panel lateral para registrar cada platillo."
      />
    </div>
  );
}
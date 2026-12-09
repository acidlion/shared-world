import { Film } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/shared";

export default function MediaPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Lista compartida"
        description="Películas, series, libros, música y recomendaciones pendientes."
      />

      <EmptyState
        icon={<Film className="h-6 w-6" />}
        title="Módulo multimedia listo para la Fase 6"
        description="Aquí podrás agregar títulos, filtrar por categoría o estado, sortear un pendiente al azar y guardar reseñas independientes."
      />
    </div>
  );
}
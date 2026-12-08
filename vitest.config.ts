import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Entorno Node para probar servicios y reglas de negocio en src/services/
    environment: "node",
    // Permite pasar CI sin error mientras se escriben las pruebas de la Fase 4
    passWithNoTests: true,
  },
  resolve: {
    alias: {
      // Replica el alias "@/*" de tsconfig.json dentro de las pruebas
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
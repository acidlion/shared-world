import fs from "node:fs";
import path from "node:path";

// Estructura mínima que necesitamos leer de world-countries/countries.json
interface RawWorldCountry {
  cca2?: string;
  ccn3?: string;
}

const ROOT_DIR = process.cwd();
const TOPOJSON_SOURCE = path.join(
  ROOT_DIR,
  "node_modules",
  "world-atlas",
  "countries-110m.json"
);
const TOPOJSON_TARGET = path.join(ROOT_DIR, "src", "data", "world-countries.json");

const COUNTRIES_SOURCE = path.join(
  ROOT_DIR,
  "node_modules",
  "world-countries",
  "countries.json"
);
const FLAGS_SOURCE_DIR = path.join(
  ROOT_DIR,
  "node_modules",
  "flag-icons",
  "flags",
  "4x3"
);
const FLAGS_TARGET_DIR = path.join(ROOT_DIR, "public", "flags");

function main(): void {
  // 1. Copia la geometría mundial TopoJSON (escala 1:110m, ligera para SVG en móvil)
  fs.mkdirSync(path.dirname(TOPOJSON_TARGET), { recursive: true });
  fs.copyFileSync(TOPOJSON_SOURCE, TOPOJSON_TARGET);

  // 2. Lee el catálogo ISO y copia solo las banderas de países con cca2 y ccn3 válidos
  const rawContent = fs.readFileSync(COUNTRIES_SOURCE, "utf8");
  const rawCountries = JSON.parse(rawContent) as RawWorldCountry[];

  fs.mkdirSync(FLAGS_TARGET_DIR, { recursive: true });

  let copiedFlags = 0;
  let missingFlags = 0;

  for (const country of rawCountries) {
    const isoCode = country.cca2?.trim().toUpperCase() ?? "";
    const isoNumeric = country.ccn3?.trim() ?? "";

    // Omite territorios sin código ISO numérico estándar de 3 dígitos
    if (isoCode.length !== 2 || isoNumeric.length !== 3) {
      continue;
    }

    const fileName = `${isoCode.toLowerCase()}.svg`;
    const sourceFlagPath = path.join(FLAGS_SOURCE_DIR, fileName);
    const targetFlagPath = path.join(FLAGS_TARGET_DIR, fileName);

    if (fs.existsSync(sourceFlagPath)) {
      fs.copyFileSync(sourceFlagPath, targetFlagPath);
      copiedFlags += 1;
    } else {
      missingFlags += 1;
    }
  }

  console.log(`TopoJSON copiado en: ${path.relative(ROOT_DIR, TOPOJSON_TARGET)}`);
  console.log(
    `Banderas SVG copiadas: ${copiedFlags} (omitidas por ausencia de archivo: ${missingFlags})`
  );
}

main();
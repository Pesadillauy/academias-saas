import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Las herramientas de compilación las carga Turbopack con require.
  { files: ["scripts/**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
  // Los enlaces van con componentes/ui/Enlace: el de Next pide de antemano todo lo que aparece en pantalla.
  { files: ["src/**/*.{ts,tsx}"], ignores: ["src/componentes/ui/Enlace.tsx"], rules: { "no-restricted-imports": ["error", { paths: [{ name: "next/link", message: "Usá @/componentes/ui/Enlace." }] }] } },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "marca/**",
  ]),
]);

export default eslintConfig;

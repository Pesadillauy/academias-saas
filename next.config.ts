import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Segundos que el navegador reusa las pestañas que se traen de antemano. Todo lo demás se pide de nuevo al abrirlo.
    // Una acción que cambia lo que muestra una pestaña, o adónde lleva, tiene que llamar a revalidatePath: borra todo lo guardado.
    staleTimes: { dynamic: 0, static: 180 },
    serverActions: { allowedOrigins: ["noxpory.com", "pulsolook.com", "www.pulsolook.com"], bodySizeLimit: "6mb" },
  },
  // Bajo noxpory.com/academias: NEXT_PUBLIC_BASE_PATH=/academias (se fija en build).
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // Suma el portugués a cada texto (docs/10-idiomas.md).
      "*.{ts,tsx}": {
        condition: { all: [{ not: "foreign" }, { path: /^src\/(?!idiomas\/)/ }] },
        loaders: ["./scripts/idiomas/cargador.cjs"],
      },
    },
  },
  // El service worker de los avisos tiene que actualizarse apenas cambia; Cloudflare guarda los .js por horas.
  headers: async () => [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] }],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

export default nextConfig;

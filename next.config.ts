import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: { serverActions: { allowedOrigins: ["noxpory.com", "pulsolook.com", "www.pulsolook.com"], bodySizeLimit: "6mb" } },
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

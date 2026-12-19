import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bajo noxpory.com/academias: NEXT_PUBLIC_BASE_PATH=/academias (se fija en build).
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

export default nextConfig;

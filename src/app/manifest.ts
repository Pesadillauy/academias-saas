import type { MetadataRoute } from "next";
import { BASE_PATH, conBase } from "@/lib/rutas";

/**
 * Lo que el teléfono necesita para instalar PulsoLook como app.
 * El alcance es la subruta: noxpory.com lo comparten otros proyectos y sus páginas no son parte de la app.
 * `id` identifica la app instalada: si cambia, el teléfono la toma como otra app.
 */
export default function manifest(): MetadataRoute.Manifest {
  const inicio = BASE_PATH || "/";
  return {
    id: inicio,
    name: "PulsoLook",
    short_name: "PulsoLook",
    description: "Cursos, clases en vivo y comunidad de barbería, peluquería, colorimetría, uñas, estética y maquillaje.",
    lang: "es",
    start_url: inicio,
    scope: inicio,
    display: "standalone",
    background_color: "#0B0C0E",
    theme_color: "#0B0C0E",
    categories: ["education", "social", "lifestyle"],
    icons: [
      { src: conBase("/app/icono-192.png"), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: conBase("/app/icono-512.png"), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: conBase("/app/icono-maskable-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Accesos al mantener apretado el ícono.
    shortcuts: [
      { name: "Publicar un trabajo", short_name: "Publicar", url: conBase("/?publicar=trabajo") },
      { name: "Mis cursos", url: conBase("/mi-aprendizaje") },
      { name: "Mensajes", url: conBase("/mensajes") },
    ],
  };
}

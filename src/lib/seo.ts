import type { Metadata } from "next";
import { env } from "@/lib/env";
import { BASE_PATH, conBase, urlSitio } from "@/lib/rutas";

/** Logo y eslogan, 1200 × 630. */
export const IMAGEN_COMPARTIR = "/compartir.png";

/** Título, descripción, URL canónica y tarjeta para compartir de una página pública. */
export function metadatosPublicos({ titulo, descripcion, ruta, imagen }: { titulo: string; descripcion: string; ruta: string; imagen?: string | null }): Metadata {
  const d = descripcion.replace(/\s+/g, " ").trim();
  const description = d.length > 160 ? `${d.slice(0, 157).trimEnd()}…` : d;
  // Las portadas SVG no se muestran al compartir; en ese caso queda la imagen de marca.
  const propia = imagen && !/\.svg($|\?)/.test(conBase(imagen)) ? imagen : IMAGEN_COMPARTIR;
  const url = propia.startsWith("/") ? urlSitio(conBase(propia).slice(BASE_PATH.length), env.NEXT_PUBLIC_SITIO_URL) : propia;
  const publica = urlSitio(ruta, env.NEXT_PUBLIC_SITIO_URL);
  return { title: titulo, description, alternates: { canonical: publica }, openGraph: { title: titulo, description, url: publica, siteName: "PulsoLook", locale: "es_UY", type: "website", images: [url] }, twitter: { card: "summary_large_image", images: [url] } };
}

/** JSON-LD seguro dentro de <script>: los textos los escriben usuarios. */
export const jsonLd = (datos: object) => JSON.stringify(datos).replace(/</g, "\\u003c");

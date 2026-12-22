import type { Metadata } from "next";
import { pedidoActual, RUTA_IDIOMA } from "@/idiomas/idioma";
import { env } from "@/lib/env";
import { BASE_PATH, conBase, urlSitio } from "@/lib/rutas";

/** Logo y eslogan, 1200 × 630. */
export const IMAGEN_COMPARTIR = "/compartir.png";

/** Título, descripción, URL canónica y tarjeta para compartir de una página pública. */
export function metadatosPublicos(p: { titulo: string; descripcion: string; ruta: string; imagen?: string | null; tipo?: "website" | "article" }): Metadata {
  const { ruta, imagen, tipo = "website" } = p;
  const description = () => {
    const d = p.descripcion.replace(/\s+/g, " ").trim();
    return d.length > 160 ? `${d.slice(0, 157).trimEnd()}…` : d;
  };
  // Las portadas SVG no se muestran al compartir; en ese caso queda la imagen de marca.
  const propia = imagen && !/\.svg($|\?)/.test(conBase(imagen)) ? imagen : IMAGEN_COMPARTIR;
  const url = propia.startsWith("/") ? urlSitio(conBase(propia).slice(BASE_PATH.length), env.NEXT_PUBLIC_SITIO_URL) : propia;
  // Al compartir un enlace /pt, la vista previa tiene que apuntar a ese mismo enlace.
  const publica = urlSitio((RUTA_IDIOMA.exec(pedidoActual()?.ruta ?? "")?.[0] ?? "") + ruta, env.NEXT_PUBLIC_SITIO_URL);
  // Los textos se leen en cada visita, no al cargar el archivo: dependen del idioma de quien mira.
  return {
    get title() { return p.titulo; },
    get description() { return description(); },
    alternates: { canonical: publica },
    openGraph: { get title() { return p.titulo; }, get description() { return description(); }, url: publica, siteName: "PulsoLook", locale: "es_UY", type: tipo, images: [url] },
    twitter: { card: "summary_large_image", images: [url] },
  };
}

/** PulsoLook para los buscadores. */
export const organizacion = () => ({ "@type": "Organization", name: "PulsoLook", url: urlSitio("", env.NEXT_PUBLIC_SITIO_URL), logo: urlSitio("/app/icono-512.png", env.NEXT_PUBLIC_SITIO_URL) });

/** Camino de páginas que Google muestra arriba del título. Empieza en el inicio. */
export const migas = (camino: [nombre: string, ruta: string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: ([["PulsoLook", ""], ...camino] as [string, string][]).map(([name, ruta], i) => ({ "@type": "ListItem", position: i + 1, name, item: urlSitio(ruta, env.NEXT_PUBLIC_SITIO_URL) })),
});

/** JSON-LD seguro dentro de <script>: los textos los escriben usuarios. */
export const jsonLd = (datos: object) => JSON.stringify(datos).replace(/</g, "\\u003c");

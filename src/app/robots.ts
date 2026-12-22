import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { BASE_PATH, urlSitio } from "@/lib/rutas";

export default function robots(): MetadataRoute.Robots {
  const privadas = ["/panel", "/admin", "/aula", "/mi-aprendizaje", "/comunidad", "/descubrir", "/trabajo", "/recetario", "/mensajes", "/historias", "/perfil", "/turnos", "/agenda", "/reservar", "/checkout", "/vender/", "/tienda/carrito", "/tienda/comprar", "/compras", "/api", "/laboratorio", "/probar-camara", "/clave-nueva"];
  return { rules: { userAgent: "*", allow: `${BASE_PATH}/`, disallow: privadas.map((r) => BASE_PATH + r) }, sitemap: urlSitio("/sitemap.xml", env.NEXT_PUBLIC_SITIO_URL) };
}

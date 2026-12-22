import type { MetadataRoute } from "next";
import { GUIAS } from "@/contenido/guias";
import { LEGALES } from "@/contenido/legales";
import { env, supabaseConfigurado } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const url = (ruta: string) => urlSitio(ruta, env.NEXT_PUBLIC_SITIO_URL);
  const fijas = ["", "/explorar", "/planes", "/guias", "/guia-docente", "/tienda", "/vender", "/ayuda", "/arrepentimiento", "/muro", "/desafios", "/mentorias", "/oportunidades", "/instalar", ...(env.FOUNDER_PASS === "1" ? ["/fundadores"] : []), ...Object.keys(LEGALES).map((k) => `/legales/${k}`)].map((r) => ({ url: url(r) }));
  const guias = GUIAS.map((g) => ({ url: url(`/guias/${g.slug}`), lastModified: g.revisada }));
  if (!supabaseConfigurado) return [...fijas, ...guias];
  const supabase = await crearClienteServidor();
  const [{ data: rubros }, { data: academias }, { data: cursos }, { data: productos }] = await Promise.all([
    supabase.from("rubros").select("slug").eq("activo", true).order("orden"),
    supabase.from("academias").select("slug").eq("estado", "activa").eq("ejemplo", false).limit(5000),
    supabase.from("cursos").select("slug, actualizado_en, academias!inner(slug, estado)").eq("estado", "publicado").eq("academias.estado", "activa").eq("academias.ejemplo", false).limit(20000),
    supabase.from("productos").select("id, actualizado_en, vendedores!inner(estado)").eq("publicado", true).eq("oculto", false).eq("vendedores.estado", "aprobado").limit(20000),
  ]);
  const conCursos = new Set((cursos ?? []).map((c) => (c.academias as unknown as { slug: string }).slug));
  return [
    ...fijas,
    ...(rubros ?? []).map((r) => ({ url: url(`/rubros/${r.slug}`) })),
    ...guias,
    ...(academias ?? []).filter((a) => conCursos.has(a.slug)).map((a) => ({ url: url(`/a/${a.slug}`) })),
    ...(cursos ?? []).map((c) => ({ url: url(`/a/${(c.academias as unknown as { slug: string }).slug}/${c.slug}`), lastModified: c.actualizado_en })),
    ...(productos ?? []).map((p) => ({ url: url(`/tienda/producto/${p.id}`), lastModified: p.actualizado_en })),
  ];
}

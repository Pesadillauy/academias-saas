import type { Metadata } from "next";
import { metadatosPublicos } from "@/lib/seo";
import { Destacados } from "@/componentes/publicidad/Destacados";
import { Filtros } from "@/componentes/catalogo/Filtros";
import { GrillaCursos } from "@/componentes/catalogo/TarjetaCurso";
import { Encabezado, Vacio } from "@/componentes/ui/basicos";
import { buscarCursos, listarRubros } from "@/lib/catalogo";

export async function generateMetadata({ searchParams }: PageProps<"/explorar">): Promise<Metadata> {
  const { rubro } = await searchParams;
  const r = (await listarRubros()).find((x) => x.slug === rubro);
  // Los demás filtros son variantes de la misma página.
  return metadatosPublicos({ titulo: r ? `Cursos de ${r.nombre.toLowerCase()}` : "Explorar cursos", descripcion: `Cursos ${r ? `de ${r.nombre.toLowerCase()} ` : "de barbería, peluquería, color, uñas y estética "}con práctica corregida por docentes y clases en vivo.`, ruta: r ? `/explorar?rubro=${r.slug}` : "/explorar" });
}

export default async function Explorar({ searchParams }: PageProps<"/explorar">) {
  const raw = await searchParams;
  const sp = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])) as Record<string, string | undefined>;
  const [rubros, cursos] = await Promise.all([listarRubros(), buscarCursos(sp)]);
  const rubro = rubros.find((r) => r.slug === sp.rubro);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Encabezado titulo={rubro ? `Cursos de ${rubro.nombre.toLowerCase()}` : "Explorar cursos"} subtitulo={`${cursos.length} curso${cursos.length === 1 ? "" : "s"}`} />
      <Filtros rubros={rubros} sp={sp} />
      {!sp.q && <div className="mt-8"><Destacados rubro={rubro?.slug} /></div>}
      <div className="mt-8">{cursos.length ? <GrillaCursos cursos={cursos} /> : <Vacio titulo="No encontramos cursos con esos filtros" texto="Probá con otro rubro o con otras palabras." />}</div>
    </div>
  );
}

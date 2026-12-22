import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { cache } from "react";
import { GrillaCursos } from "@/componentes/catalogo/TarjetaCurso";
import { Vista } from "@/componentes/comun/Vista";
import { GrillaProductos } from "@/componentes/tienda/TarjetaProducto";
import { TarjetasGuia } from "@/componentes/guias/TarjetasGuia";
import { GUIAS } from "@/contenido/guias";
import { buscarCursos, listarRubros } from "@/lib/catalogo";
import { env } from "@/lib/env";
import { conBase } from "@/lib/rutas";
import { buscarProductos } from "@/lib/tienda";
import { jsonLd, metadatosPublicos, migas } from "@/lib/seo";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import "../../guias/guias.css";

const cargar = cache(async (slug: string) => (await listarRubros()).find((r) => r.slug === slug));
const bajada = (r: { nombre: string; descripcion: string | null }) => r.descripcion || `Cursos de ${r.nombre.toLowerCase()} con práctica corregida por docentes, clases en vivo y una comunidad del oficio.`;

export async function generateMetadata({ params }: PageProps<"/rubros/[rubro]">): Promise<Metadata> {
  const r = await cargar((await params).rubro);
  return r ? metadatosPublicos({ titulo: `Cursos de ${r.nombre.toLowerCase()} online`, descripcion: bajada(r), ruta: `/rubros/${r.slug}`, imagen: r.imagen_url }) : {};
}

/** Página de entrada desde buscadores: todo lo que hay de un rubro. Los filtros viven en /explorar. */
export default async function PaginaRubro({ params }: PageProps<"/rubros/[rubro]">) {
  const r = await cargar((await params).rubro);
  if (!r) notFound();
  const db = await crearClienteServidor();
  const [cursos, { data: categorias }, rubros, user, productos] = await Promise.all([
    buscarCursos({ rubro: r.slug, limite: 12 }),
    db.from("categorias").select("id, nombre").eq("rubro_id", r.id).order("nombre"),
    listarRubros(), usuarioActual(), buscarProductos({ rubro: r.slug, limite: 4 }),
  ]);
  const nombre = r.nombre.toLowerCase();
  const guias = [...GUIAS.filter((g) => g.rubro === r.slug), ...GUIAS.filter((g) => g.rubro === null)];
  const catalogo = `/explorar?rubro=${r.slug}`;
  return (
    <div className="rubro">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", ...migas([["Cursos", "/explorar"], [r.nombre, `/rubros/${r.slug}`]]) }) }} />
      <Vista rubro={r.slug} cuenta={!!user} />
      <header className="entrada" style={r.imagen_url ? { backgroundImage: `linear-gradient(#0b0c0e26,#0b0c0ed9 45%,#0b0c0ef2),url(${JSON.stringify(conBase(r.imagen_url))})` } : undefined}>
        <h1>Cursos de {nombre}</h1>
        <p className="bajada">{bajada(r)}</p>
        <div>{!user && <Link className="boton" href="/registro">Crear cuenta gratis</Link>}<Link className="boton-2" href={catalogo}>Ver el catálogo</Link></div>
      </header>
      {cursos.length > 0 && <section><h2>Cursos disponibles</h2><div className="mt-4"><GrillaCursos cursos={cursos} /></div></section>}
      {!!categorias?.length && <section><h2>Temas</h2><nav className="temas" aria-label={`Temas de ${nombre}`}>{categorias.map((c) => <Link key={c.id} href={`${catalogo}&categoria=${c.id}`}>{c.nombre}</Link>)}</nav></section>}
      {productos.length > 0 && <section><h2>Productos para {nombre}</h2><div className="mt-4"><GrillaProductos productos={productos} /></div><p className="mt-4"><Link className="boton-2" href={`/tienda?rubro=${r.slug}`}>Ver todos</Link></p></section>}
      <section><h2>Guías para leer gratis</h2><TarjetasGuia guias={guias} /></section>
      <section className="seguir">
        <h2>¿Enseñás {nombre}?</h2>
        <p>Abrí tu academia con tu marca, subí tus cursos, da clases en vivo y cobrá desde un solo lugar.</p>
        <div><Link className="boton" href={env.FOUNDER_PASS === "1" ? "/fundadores" : "/planes"}>Abrir mi academia</Link></div>
      </section>
      <section><h2>Otros rubros</h2><nav className="temas" aria-label="Otros rubros">{rubros.filter((x) => x.id !== r.id).map((x) => <Link key={x.id} href={`/rubros/${x.slug}`}>{x.nombre}</Link>)}</nav></section>
    </div>
  );
}

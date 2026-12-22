import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { GrillaCursos } from "@/componentes/catalogo/TarjetaCurso";
import { Vista } from "@/componentes/comun/Vista";
import { TarjetasGuia } from "@/componentes/guias/TarjetasGuia";
import { buscarGuia, guiasRelacionadas, minutosLectura } from "@/contenido/guias";
import { buscarCursos, listarRubros } from "@/lib/catalogo";
import { env } from "@/lib/env";
import { conBase, urlSitio } from "@/lib/rutas";
import { jsonLd, metadatosPublicos, migas, organizacion } from "@/lib/seo";
import { usuarioActual } from "@/lib/supabase/servidor";
import "../guias.css";

export async function generateMetadata({ params }: PageProps<"/guias/[guia]">): Promise<Metadata> {
  const g = buscarGuia((await params).guia);
  return g ? metadatosPublicos({ titulo: g.titulo, descripcion: g.descripcion, ruta: `/guias/${g.slug}`, imagen: g.imagen, tipo: "article" }) : {};
}

export default async function PaginaGuia({ params }: PageProps<"/guias/[guia]">) {
  const g = buscarGuia((await params).guia);
  if (!g) notFound();
  const [rubros, cursos, user] = await Promise.all([listarRubros(), g.rubro ? buscarCursos({ rubro: g.rubro, limite: 3 }) : [], usuarioActual()]);
  const rubro = rubros.find((r) => r.slug === g.rubro);
  const url = urlSitio(`/guias/${g.slug}`, env.NEXT_PUBLIC_SITIO_URL);
  const datos = [
    { "@type": "Article", headline: g.titulo, description: g.descripcion, inLanguage: "es", datePublished: g.revisada, dateModified: g.revisada, mainEntityOfPage: url, image: urlSitio(g.imagen, env.NEXT_PUBLIC_SITIO_URL), author: organizacion(), publisher: organizacion() },
    migas([["Guías", "/guias"], [g.titulo, `/guias/${g.slug}`]]),
  ];
  const docente = g.para === "docente";
  return (
    <>
      <article className="guia">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@graph": datos }) }} />
        {rubro && <Vista rubro={rubro.slug} cuenta={!!user} />}
        <Link className="volver" href="/guias">Guías</Link>
        <h1>{g.titulo}</h1>
        <p className="bajada">{g.descripcion}</p>
        <p className="dato">{minutosLectura(g)} min de lectura · Revisada el {new Date(`${g.revisada}T12:00:00Z`).toLocaleDateString("es-UY", { day: "numeric", month: "long", year: "numeric" })}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="foto" src={conBase(g.imagen)} alt="" />
        {g.secciones.map((s) => (
          <section key={s.titulo}>
            <h2>{s.titulo}</h2>
            {s.parrafos?.map((p) => <p key={p}>{p}</p>)}
            {s.tabla && (
              <div className="tabla" tabIndex={0} role="region" aria-label={s.titulo}>
                <table>
                  <thead><tr>{s.tabla.columnas.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
                  <tbody>{s.tabla.filas.map((f) => <tr key={f[0]}>{f.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>))}</tr>)}</tbody>
                </table>
              </div>
            )}
            {s.pasos && <ol>{s.pasos.map((p) => <li key={p}>{p}</li>)}</ol>}
            {s.lista && <ul>{s.lista.map((l) => <li key={l}>{l}</li>)}</ul>}
          </section>
        ))}
        <section>
          <h2>Preguntas frecuentes</h2>
          <div className="preguntas">{g.preguntas.map((p) => <details key={p.pregunta}><summary>{p.pregunta}</summary><p>{p.respuesta}</p></details>)}</div>
        </section>
        <aside className="seguir">
          <h2>{docente ? "Abrí tu academia" : "Practicalo con quien vive del oficio"}</h2>
          <p>{docente ? "Tu marca, tus cursos y tus clases en vivo en un solo lugar." : "En PulsoLook avanzás por módulos, mostrás tu práctica y un docente te la corrige."}</p>
          <div>
            {docente
              ? <><Link className="boton" href={env.FOUNDER_PASS === "1" ? "/fundadores" : "/planes"}>Quiero enseñar</Link><Link className="boton-2" href="/guia-docente">Cómo se arma un curso</Link></>
              : <><Link className="boton" href={rubro ? `/rubros/${rubro.slug}` : "/explorar"}>{rubro ? `Ver cursos de ${rubro.nombre.toLowerCase()}` : "Ver cursos"}</Link>{!user && <Link className="boton-2" href="/registro">Crear cuenta gratis</Link>}</>}
          </div>
        </aside>
      </article>
      <div className="guias">
        {cursos.length > 0 && <section><h2>Cursos de {rubro?.nombre.toLowerCase()}</h2><div className="mt-4"><GrillaCursos cursos={cursos} /></div></section>}
        <section><h2>Seguí leyendo</h2><TarjetasGuia guias={guiasRelacionadas(g)} /></section>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { recomendar } from "@/acciones/curriculum";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { CompartirEnlace } from "@/componentes/curriculum/CompartirEnlace";
import "@/componentes/curriculum/curriculum.css";
import { Estrellas, Promedio } from "@/componentes/curso/Estrellas";
import { Avatar } from "@/componentes/ui/Avatar";
import { AreaTexto, MensajeError } from "@/componentes/ui/basicos";
import { fechaLarga, lineaCv } from "@/dominio/curriculum";
import { verCurriculum } from "@/lib/curriculum";
import { conBase } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function generateMetadata({ params }: PageProps<"/cv/[codigo]">): Promise<Metadata> {
  const r = await verCurriculum((await params).codigo);
  // Lo ve quien recibe el enlace: no va a buscadores ni se le cuenta la dirección a otros sitios.
  const privado = { robots: { index: false, follow: false }, referrer: "same-origin" as const };
  if (!r) return { title: "Currículum", ...privado };
  const title = `Currículum de ${r.cv.nombre}`, description = r.cv.titular ?? "Certificados, trabajos y opiniones en PulsoLook.";
  return { title, description, ...privado, openGraph: { title, description, siteName: "PulsoLook" } };
}

export default async function PaginaCurriculum({ params, searchParams }: PageProps<"/cv/[codigo]">) {
  const { codigo } = await params, r = await verCurriculum(codigo);
  if (!r) notFound();
  const { cv, usuario, mio } = r, { recomendacion } = await searchParams;
  const puedeRecomendar = !!usuario && !mio && !!(await (await crearClienteServidor()).rpc("academia_para_recomendar", { p_codigo: codigo })).data;
  const linea = lineaCv(cv);
  const lateral = !!(cv.certificados.length || cv.cursos.length || cv.redes.length || cv.especialidades);
  const vacio = !cv.presentacion && !cv.busca && !cv.experiencia.length && !cv.trabajos.length && !cv.recomendaciones.length && !cv.valoracion && !lateral;
  return (
    <article className="cv">
      {mio && (
        <p className="cv-dueno">
          {cv.compartido ? "Así ven tu currículum quienes tienen el enlace. " : "Por ahora solo lo ves vos. Para enviarlo, primero activá compartir. "}
          <Link href="/perfil/editar/curriculum">Editar mi currículum</Link>
        </p>
      )}
      <div className="cv-barra">
        <a className="cv-boton" data-principal="" href={conBase(`/cv/${codigo}/pdf`)} download>Descargar PDF</a>
        {cv.compartido && <CompartirEnlace ruta={"/cv/" + codigo} titulo={"Currículum de " + cv.nombre} />}
      </div>
      <header className="cv-cabeza">
        {cv.foto && <Avatar nombre={cv.nombre} foto={cv.foto} t={124} />}
        <div>
          <h1>{cv.nombre}</h1>
          {cv.titular && <p className="cv-titular">{cv.titular}</p>}
          {linea && <p className="cv-linea">{linea}</p>}
          {(cv.telefono || cv.correo) && <p className="cv-contacto">{cv.telefono && <a href={"tel:" + cv.telefono.replace(/[^\d+]/g, "")}>{cv.telefono}</a>}{cv.correo && <a href={"mailto:" + cv.correo}>{cv.correo}</a>}</p>}
        </div>
      </header>
      <div className="cv-cuerpo" data-lateral={lateral ? "" : undefined}>
        <div>
          {vacio && <p className="cv-texto">Este currículum todavía no tiene más datos.</p>}
          {cv.presentacion && <section><h2>Sobre mí</h2><p className="cv-texto">{cv.presentacion}</p></section>}
          {cv.busca && <section><h2>Qué busco</h2><p className="cv-texto">{cv.busca}</p></section>}
          {cv.experiencia.length > 0 && <section><h2>Experiencia</h2><ul className="cv-lista">{cv.experiencia.map((e, i) => <li key={i}><strong>{e.puesto}</strong>{(e.lugar || e.periodo) && <small>{[e.lugar, e.periodo].filter(Boolean).join(" · ")}</small>}{e.detalle && <p>{e.detalle}</p>}</li>)}</ul></section>}
          {cv.trabajos.length > 0 && (
            <section><h2>Trabajos</h2><div className="cv-trabajos">{cv.trabajos.map((t) => (
              // eslint-disable-next-line @next/next/no-img-element
              <figure key={t.id}><img src={t.foto} alt={t.texto.slice(0, 120)} /><figcaption>{t.texto}</figcaption></figure>
            ))}</div></section>
          )}
          {(cv.recomendaciones.length > 0 || cv.valoracion) && (
            <section>
              <h2>Opiniones</h2>
              <div className="cv-opiniones">
                {cv.recomendaciones.map((o) => <figure key={o.id}><blockquote>“{o.texto}”</blockquote><figcaption>{o.autor}, docente en {o.academia}</figcaption></figure>)}
                {cv.valoracion && <p>En sus cursos: <Promedio v={cv.valoracion} /></p>}
                {cv.opiniones.map((o) => <figure key={o.id}><Estrellas valor={o.puntaje} t={15} /><blockquote>“{o.texto}”</blockquote><figcaption>{o.autor}, en {o.curso}</figcaption></figure>)}
              </div>
            </section>
          )}
        </div>
        {lateral && (
          <div>
            {cv.certificados.length > 0 && <section><h2>Certificados</h2><ul className="cv-lista">{cv.certificados.map((c) => <li key={c.codigo}><strong>{c.titulo}</strong><small>{c.academia} · {fechaLarga(c.fecha)}</small><Link href={"/certificados/" + c.codigo}>Comprobar certificado</Link></li>)}</ul></section>}
            {cv.especialidades && <section><h2>Especialidades</h2><p>{cv.especialidades}</p></section>}
            {cv.cursos.length > 0 && <section><h2>Cursos que dicta</h2><ul className="cv-lista">{cv.cursos.map((c) => <li key={c.ruta}><strong>{c.titulo}</strong><small>{c.academia}</small><Link href={c.ruta}>Ver curso</Link></li>)}</ul></section>}
            {cv.redes.length > 0 && <section><h2>Redes</h2><ul className="cv-lista">{cv.redes.map((e) => <li key={e.red}><small>{e.nombre}</small><a href={e.href} target="_blank" rel="noopener noreferrer">{e.texto}</a></li>)}</ul></section>}
          </div>
        )}
      </div>
      {puedeRecomendar && (
        <section className="cv-recomendar" id="recomendar">
          <h2>Recomendar a {cv.nombre}</h2>
          {recomendacion === "enviada" ? <p role="status">Gracias. Se va a ver cuando {cv.nombre} la acepte.</p> : <>
            <p>Le enseñaste en una academia. Contá cómo trabaja: tu nombre aparece junto al texto.</p>
            <form action={recomendar}>
              <input type="hidden" name="codigo" value={codigo} />
              <AreaTexto name="texto" required minLength={10} maxLength={600} aria-label="Tu recomendación" />
              {typeof recomendacion === "string" && <MensajeError mensaje={recomendacion} />}
              <BotonEnvio className="min-h-11" textoCargando="Enviando…">Enviar recomendación</BotonEnvio>
            </form>
          </>}
        </section>
      )}
      <p className="cv-firma">Currículum hecho en PulsoLook. Los certificados se pueden comprobar en la página.</p>
    </article>
  );
}

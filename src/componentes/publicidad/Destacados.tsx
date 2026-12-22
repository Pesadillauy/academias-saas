import { PrecioVisible } from "@/componentes/catalogo/TarjetaCurso";
import { Anuncio } from "@/componentes/publicidad/Anuncio";
import { listarPromocionados, type Promocionado } from "@/lib/publicidad";
import { conBase } from "@/lib/rutas";
import { usuarioActual } from "@/lib/supabase/servidor";
import "./destacados.css";

function Ficha({ p, cuenta }: { p: Promocionado; cuenta: boolean }) {
  const esCurso = p.tipo === "curso";
  const foto = esCurso ? p.curso.portada_url || p.curso.rubros?.imagen_url : p.academia.portada_url || p.academia.logo_url;
  return (
    <Anuncio href={esCurso ? `/a/${p.curso.academias?.slug}/${p.curso.slug}` : `/a/${p.academia.slug}`} academia={esCurso ? p.academiaId : p.academia.id} curso={esCurso ? p.curso.id : null} cuenta={cuenta}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span className="destacado-foto">{foto && <img src={conBase(foto)} alt="" loading="lazy" />}</span>
      <span className="destacado-texto">
        <small>Promocionado</small>
        <strong>{esCurso ? p.curso.titulo : p.academia.nombre}</strong>
        <span>{esCurso ? p.curso.academias?.nombre : "Academia"}</span>
        {esCurso && <em><PrecioVisible curso={p.curso} /></em>}
      </span>
    </Anuncio>
  );
}

/** Franja de cursos y academias promocionados. No dibuja nada si no hay ninguno. */
export async function Destacados({ rubro }: { rubro?: string }) {
  const [lista, user] = await Promise.all([listarPromocionados(rubro), usuarioActual()]);
  if (!lista.length) return null;
  return (
    <section className="destacados" aria-label="Cursos y academias promocionados">
      <h2>Cursos y academias para vos</h2>
      <ul>{lista.map((p) => <li key={p.tipo === "curso" ? p.curso.id : p.academia.id}><Ficha p={p} cuenta={!!user} /></li>)}</ul>
    </section>
  );
}

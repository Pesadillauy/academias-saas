import Link from "@/componentes/ui/Enlace";
import type { SupabaseClient } from "@supabase/supabase-js";
import { responder } from "@/acciones/oportunidades";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Avatar } from "@/componentes/ui/Avatar";
import { haceCuanto } from "@/dominio/fecha";
import { firmarFotos } from "@/lib/trabajos";

interface Fila { id: string; persona_id: string; mensaje: string; estado: "pendiente" | "aceptada" | "rechazada"; curriculum_codigo: string | null; creado_en: string; perfiles: { nombre: string; usuario: string | null; avatar_url: string | null; oficio: string | null; ciudad: string | null } | null }
interface Certificado { codigo: string; perfil_id: string; cursos: { titulo: string } | null; academias: { nombre: string } | null }
const ORDEN = { pendiente: 0, aceptada: 1, rechazada: 2 };

/** Las personas anotadas, solo para quien publicó. En un trabajo suma sus certificados y sus últimos trabajos. */
export async function Anotados({ db, id, trabajo }: { db: SupabaseClient; id: string; trabajo: boolean }) {
  const { data } = await db.from("postulaciones").select("id,persona_id,mensaje,estado,curriculum_codigo,creado_en,perfiles(nombre,usuario,avatar_url,oficio,ciudad)")
    .eq("oportunidad_id", id).neq("estado", "retirada").order("creado_en").limit(200).returns<Fila[]>();
  const filas = (data ?? []).sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado]);
  if (!filas.length) return <div className="op-caja"><h2>Todavía no se anotó nadie</h2><p>Te avisamos cuando alguien se anote. Compartí el enlace de esta página para que llegue a más gente.</p></div>;
  const personas = filas.map((f) => f.persona_id);
  const [{ data: certificados }, obras] = trabajo ? await Promise.all([
    db.from("certificados").select("codigo,perfil_id,cursos(titulo),academias(nombre)").in("perfil_id", personas).order("emitido_en", { ascending: false }).returns<Certificado[]>(),
    Promise.all(personas.map(async (p) => (await db.from("trabajos").select("id,autor,fotos").eq("autor", p).order("creado", { ascending: false }).limit(4)).data ?? [])),
  ]) : [{ data: [] as Certificado[] }, [] as { id: string; autor: string; fotos: number }[][]];
  const fotos = await firmarFotos(db, obras.flat().map((t) => ({ ...t, fotos: 1 })));
  const ahora = new Date().getTime();
  return (
    <section className="op-detalle">
      <h2>{filas.length === 1 ? "1 persona anotada" : `${filas.length} personas anotadas`}</h2>
      {filas.map((f, i) => {
        const nombre = f.perfiles?.nombre || "Miembro", suyos = (certificados ?? []).filter((c) => c.perfil_id === f.persona_id), hechos = (obras[i] ?? []).filter((t) => fotos[t.id]?.[0]);
        return (
          <article className="op-caja" key={f.id}>
            <Link className="op-persona" href={"/perfil/" + (f.perfiles?.usuario || f.persona_id)}>
              <Avatar nombre={nombre} foto={f.perfiles?.avatar_url} t={48} />
              <span><strong>{nombre}</strong><small>{[f.perfiles?.oficio, f.perfiles?.ciudad, haceCuanto(f.creado_en, ahora)].filter(Boolean).join(" · ")}</small></span>
            </Link>
            {f.mensaje && <p>{f.mensaje}</p>}
            {trabajo && (suyos.length > 0
              ? <div className="op-certificados"><strong>Certificados</strong>{suyos.map((c) => <Link key={c.codigo} href={"/certificados/" + c.codigo}>{c.cursos?.titulo ?? "Curso completado"}{c.academias && ` · ${c.academias.nombre}`}</Link>)}</div>
              : <p>Todavía no tiene certificados de PulsoLook.</p>)}
            {hechos.length > 0 && <div className="op-trabajos">{hechos.map((t) => (
              // eslint-disable-next-line @next/next/no-img-element
              <Link key={t.id} href={"/trabajo/" + t.id}><img src={fotos[t.id][0]} alt={"Trabajo de " + nombre} loading="lazy" /></Link>
            ))}</div>}
            <div className="op-botones">
              {f.estado === "aceptada" && <Link className="boton" href={"/mensajes?con=" + f.persona_id}>Escribirle</Link>}
              {f.curriculum_codigo && <Link className="boton-2" href={"/cv/" + f.curriculum_codigo}>Ver currículum</Link>}
              <form action={responder}>
                <input type="hidden" name="id" value={f.id} /><input type="hidden" name="oportunidad" value={id} />
                {f.estado !== "aceptada" && <BotonEnvio className="boton" name="op" value="aceptar" textoCargando="Un momento…">{f.estado === "rechazada" ? "Aceptar igual" : "Aceptar"}</BotonEnvio>}
                {f.estado !== "rechazada" && <BotonEnvio variante="secundario" className="boton-2" name="op" value="rechazar" textoCargando="Un momento…">{f.estado === "aceptada" ? "Cancelar" : "No, gracias"}</BotonEnvio>}
              </form>
            </div>
          </article>
        );
      })}
    </section>
  );
}

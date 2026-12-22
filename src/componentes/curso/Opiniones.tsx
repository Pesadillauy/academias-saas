import { borrarOpinion, ocultarOpinion, opinar } from "@/acciones/resenas";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Denunciar } from "@/componentes/cuidado/Denunciar";
import { Avatar } from "@/componentes/ui/Avatar";
import { AreaTexto, Campo, MensajeError } from "@/componentes/ui/basicos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { Estrella, Estrellas, Promedio, type Valoracion } from "./Estrellas";
import "./curso.css";

interface Opinion { id: string; perfil_id: string; puntaje: number; texto: string; oculta: boolean; creado_en: string; perfiles: { nombre: string | null; avatar_url: string | null } | null }

/** Opiniones de alumnos. Quien está cursando ve además el formulario para dejar la suya. */
export async function Opiniones({ curso, ruta, usuario, valoracion, error, ok }: { curso: string; ruta: string; usuario?: string; valoracion: Valoracion | null; error?: string; ok?: string }) {
  const db = await crearClienteServidor();
  const [{ data }, puede, admin, propia] = await Promise.all([
    db.from("resenas").select("id, perfil_id, puntaje, texto, oculta, creado_en, perfiles(nombre, avatar_url)").eq("curso_id", curso).order("creado_en", { ascending: false }).limit(20).returns<Opinion[]>(),
    usuario ? db.rpc("puede_resenar", { p_curso: curso }) : null,
    usuario ? db.rpc("es_admin") : null,
    usuario ? db.from("resenas").select("id, puntaje, texto, oculta").eq("curso_id", curso).eq("perfil_id", usuario).maybeSingle() : null,
  ]);
  const lista = data ?? [], mia = propia?.data;
  if (!lista.length && !puede?.data && !error && !ok) return null;
  return (
    <section id="opiniones" className="scroll-mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-semibold">Opiniones de alumnos</h2>
        {valoracion && <p className="text-sm"><Promedio v={valoracion} /></p>}
      </div>
      <div className="mt-3 space-y-3">
        <MensajeError mensaje={error} />
        {ok && <p role="status" className="rounded-lg border border-borde bg-tarjeta px-3 py-2 text-sm">{ok}</p>}
      </div>
      {puede?.data && (
        <details className="mt-4 rounded-xl border border-borde bg-tarjeta p-4" open={!mia || Boolean(error)}>
          <summary className="cursor-pointer font-medium">{mia ? "Editar mi opinión" : "Contá cómo te fue"}</summary>
          <form action={opinar} className="mt-4 space-y-4">
            <input type="hidden" name="curso_id" value={curso} />
            <input type="hidden" name="ruta" value={ruta} />
            <fieldset>
              <legend className="mb-1 text-sm font-medium">Tu puntaje</legend>
              {/* De 5 a 1 en el HTML: así CSS pinta la elegida y las anteriores. */}
              <div className="elegir-estrellas">
                {[5, 4, 3, 2, 1].map((n) => (
                  <label key={n}>
                    <input type="radio" name="puntaje" value={n} required defaultChecked={mia?.puntaje === n} />
                    <Estrella t={30} /><span className="sr-only">{n} {n === 1 ? "estrella" : "estrellas"}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Campo etiqueta="Tu opinión" ayuda="Se publica con tu nombre y tu foto de perfil.">
              <AreaTexto name="texto" required minLength={10} maxLength={600} defaultValue={mia?.texto} placeholder="Qué aprendiste, cómo son las correcciones, a quién se lo recomendarías…" />
            </Campo>
            <BotonEnvio textoCargando="Publicando…">{mia ? "Guardar cambios" : "Publicar opinión"}</BotonEnvio>
          </form>
          {mia && !mia.oculta && (
            <form action={borrarOpinion} className="mt-3">
              <input type="hidden" name="resena_id" value={mia.id} /><input type="hidden" name="ruta" value={ruta} />
              <button className="min-h-11 text-sm text-red-700 hover:underline">Borrar mi opinión</button>
            </form>
          )}
        </details>
      )}
      {lista.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {lista.map((o) => (
            <li key={o.id} className={`rounded-xl border border-borde bg-tarjeta p-4 ${o.oculta ? "opacity-60" : ""}`}>
              <div className="flex items-center gap-3">
                <Avatar nombre={o.perfiles?.nombre || "Alumno"} foto={o.perfiles?.avatar_url ?? null} t={38} />
                <div className="min-w-0"><p className="truncate font-medium">{o.perfiles?.nombre || "Alumno"}</p><Estrellas valor={o.puntaje} t={14} /></div>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed [overflow-wrap:anywhere]">{o.texto}</p>
              {o.oculta && <p className="mt-2 text-xs text-suave">Oculta por administración</p>}
              {usuario && usuario !== o.perfil_id && admin?.data !== true && <Denunciar className="enlace-denunciar" tipo="opinion" id={o.id} persona={{ id: o.perfil_id, nombre: o.perfiles?.nombre || "Alumno" }} />}
              {admin?.data === true && (
                <form action={ocultarOpinion} className="mt-2">
                  <input type="hidden" name="resena_id" value={o.id} /><input type="hidden" name="ruta" value={ruta} /><input type="hidden" name="oculta" value={o.oculta ? "0" : "1"} />
                  <button className="min-h-11 text-sm underline">{o.oculta ? "Volver a mostrar" : "Ocultar"}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

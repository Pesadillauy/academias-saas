import { Estudio } from "@/componentes/vivo/Estudio";
import Link from "@/componentes/ui/Enlace";
import { adaptadorVideo } from "@/adaptadores/video";
import { cancelarVivo, finalizarVivo, programarVivo } from "@/acciones/creador";
import { capacidadVivo } from "@/dominio/planes/limites";
import { hayReparto } from "@/adaptadores/reparto";
import { hayProveedorVivo } from "@/adaptadores/vivo";
import { faseVivo, type EstadoVideo } from "@/dominio/vivo/fase";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";
import { ZonaHoraria } from "@/componentes/creador/ZonaHoraria";
import { Campo, Encabezado, Etiqueta, Input, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";

interface Sesion {
  id: string; titulo: string; inicia_en: string; duracion_min: number; capacidad: number; estado: "programada" | "en_curso" | "finalizada" | "cancelada";
  grabar: boolean; proveedor:string; sala_id_externo: string | null; curso_id: string; video_assets: { estado: EstadoVideo } | null; cursos: { titulo: string } | null; modulos: { titulo: string } | null;
}
const ESTADO = { programada: ["Programada", "azul"], en_curso: ["En curso", "verde"], finalizada: ["Finalizada", "stone"], cancelada: ["Cancelada", "rojo"] } as const;

export default async function VivosPanel({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { supabase, academia,usuario } = await contextoConAcademia(primerValor(sp.academia));
  const plan = academia.plan;

  const [{ data: ses }, { data: cursos }] = await Promise.all([
    supabase.from("sesiones_vivo").select("id, titulo, inicia_en, duracion_min, capacidad, estado, grabar, proveedor, sala_id_externo, curso_id, video_assets(estado), cursos(titulo), modulos(titulo)").eq("academia_id", academia.id).order("inicia_en", { ascending: false }).limit(50),
    supabase.from("cursos").select("id, estado, titulo, modulos(id, titulo, orden)").eq("academia_id", academia.id).order("titulo"),
  ]);
  const sesiones = ((ses ?? []) as unknown as Sesion[]).map((s) => {
    const fase = faseVivo(s, s.video_assets?.estado ?? null);
    const abierta = fase === "programado" || fase === "en_vivo";
    return { ...s, fase, estado: abierta || s.estado === "cancelada" ? s.estado : ("finalizada" as const) };
  });
  const listaCursos = (cursos ?? []) as unknown as { id: string; estado:string; titulo: string; modulos: { id: string; titulo: string; orden: number }[] }[];

  const publicados=listaCursos.filter(c=>c.estado==="publicado").map(({id,titulo})=>({id,titulo}));
  const elegida=sesiones.find(s=>s.id===primerValor(sp.sesion)&&s.proveedor==="directo"&&s.fase==="programado");
  return (
    <>
      <Encabezado titulo="Clases en vivo" subtitulo="Prepará tu cámara y elegí un curso para empezar ahora." />
      <Avisos sp={sp} />
      {plan.max_participantes_vivo>1&&["propietario","instructor"].includes(academia.rol)&&publicados.length>0?
        <Estudio reparto={hayReparto} key={usuario.id+academia.id+(elegida?.id??"")} programada={elegida&&{id:elegida.id,titulo:elegida.titulo,curso:elegida.curso_id,grabar:elegida.grabar}} academia={academia.id} cursos={publicados} cupos={capacidadVivo(plan,hayReparto)-1} grabacion={plan.grabacion_vivos&&adaptadorVideo().admiteSubidas}/>:
        <p className="mb-5 text-suave">Para transmitir necesitás un curso publicado, permiso de docente y un plan con capacidad para alumnos.</p>}

      {plan.max_participantes_vivo > 0 && listaCursos.length > 0 && (
        <details className="mb-6"><summary className="cursor-pointer py-3 font-semibold text-primario">Programar para otra fecha</summary><Tarjeta className="mb-8 p-6">
          <h2 className="mb-4 font-medium">Programar sesión</h2>
          <form action={programarVivo} className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="academia_id" value={academia.id} />
            <ZonaHoraria />
            <Campo etiqueta="Curso">
              <Selector name="curso_id" required defaultValue="">
                <option value="" disabled>Elegí…</option>
                {listaCursos.map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}
              </Selector>
            </Campo>
            <Campo etiqueta="Módulo (opcional)" ayuda="Si lo vinculás, la asistencia cuenta para los requisitos de ese módulo.">
              <Selector name="modulo_id" defaultValue="">
                <option value="">Sin módulo</option>
                {listaCursos.map((c) => (
                  <optgroup key={c.id} label={c.titulo}>
                    {[...c.modulos].sort((a, b) => a.orden - b.orden).map((m) => <option key={m.id} value={m.id}>{m.orden}. {m.titulo}</option>)}
                  </optgroup>
                ))}
              </Selector>
            </Campo>
            <Campo etiqueta="Título">
              <Input name="titulo" required placeholder="Ej: Corrección en vivo de degradados" />
            </Campo>
            <Campo etiqueta="Fecha y hora">
              <Input name="inicia_en" type="datetime-local" required />
            </Campo>
            {hayProveedorVivo ? <><Campo etiqueta="Duración (minutos)">
              <Input name="duracion_min" type="number" min={5} max={480} defaultValue={60} />
            </Campo>
            <Campo etiqueta="Capacidad" ayuda={`Máximo de tu plan: ${plan.max_participantes_vivo}`}>
              <Input name="capacidad" type="number" min={1} max={plan.max_participantes_vivo} defaultValue={Math.min(25, plan.max_participantes_vivo)} />
            </Campo></> : <p className="text-sm text-suave md:col-span-2">Hasta {capacidadVivo(plan, hayReparto) - 1} alumnos a la vez, durante 60 minutos. El día de la clase la empezás desde esta página.</p>}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="grabar" disabled={!plan.grabacion_vivos} />
              Grabar y dejar el replay en el módulo {!plan.grabacion_vivos && <span className="text-suave">(plan Pro o superior)</span>}
            </label>
            <div className="md:col-span-2">
              <BotonEnvio textoCargando="Programando…">Programar sesión</BotonEnvio>
            </div>
          </form>
        </Tarjeta></details>
      )}
      {listaCursos.length === 0 && <p className="mb-6 text-sm text-suave">Creá un curso para poder programar clases en vivo.</p>}

      {sesiones.length === 0 ? (
        <Vacio titulo="No hay sesiones programadas" />
      ) : (
        <div className="divide-y divide-borde rounded-xl border border-borde bg-tarjeta">
          {sesiones.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-medium">{s.titulo}</p>
                <p className="text-sm text-suave">
                  {new Date(s.inicia_en).toLocaleString("es-UY", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Montevideo" })} · {s.duracion_min} min · {s.capacidad} lugares ·{" "}
                  {s.cursos?.titulo}{s.modulos ? ` › ${s.modulos.titulo}` : ""}{s.grabar ? " · se graba" : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Etiqueta color={ESTADO[s.estado][1]}>{ESTADO[s.estado][0]}</Etiqueta>
                {s.estado === "finalizada" && s.fase === "procesando" && <Etiqueta color="ambar">Preparando replay</Etiqueta>}
                {s.estado === "finalizada" && s.fase === "replay" && <Link href={`/aula/${s.curso_id}/vivo/${s.id}/replay`} className="text-sm underline">Ver replay</Link>}
                {s.proveedor === "directo" && s.fase === "programado" && <Link href={`/panel/vivos?academia=${academia.id}&sesion=${s.id}`} className="text-sm underline">Preparar y empezar</Link>}
                {s.proveedor !== "directo" && s.sala_id_externo && (s.estado === "programada" || s.estado === "en_curso") && <Link href={`/aula/${s.curso_id}/vivo/${s.id}`} className="text-sm underline">Entrar a la sala</Link>}
                {s.proveedor !== "directo" && (s.estado === "en_curso" || (s.estado === "programada" && Date.parse(s.inicia_en) <= new Date().getTime())) && (
                  <form action={finalizarVivo}>
                    <input type="hidden" name="academia_id" value={academia.id} />
                    <input type="hidden" name="sesion_id" value={s.id} />
                    <button className="text-sm underline">Finalizar clase</button>
                  </form>
                )}
                {s.estado === "programada" && (
                  <form action={cancelarVivo}>
                    <input type="hidden" name="academia_id" value={academia.id} />
                    <input type="hidden" name="sesion_id" value={s.id} />
                    <button className="text-sm text-red-700 hover:underline">Cancelar</button>
                  </form>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

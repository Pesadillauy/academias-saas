import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { comentar, completarModulo, guardarNota } from "@/acciones/aula";
import { adaptadorVideo, type Reproduccion } from "@/adaptadores/video";
import { Reproductor } from "@/componentes/aula/Reproductor";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { QuizRunner, type PreguntaQuiz } from "@/componentes/meritos/QuizRunner";
import { SubirEntrega } from "@/componentes/meritos/SubirEntrega";
import { AreaTexto, BotonLink, Etiqueta, MensajeError, Tarjeta } from "@/componentes/ui/basicos";
import type { Recurso } from "@/dominio/armador";
import { estadoRequisito } from "@/dominio/meritos/motor";
import { faseVivo, type EstadoVideo, type SesionVivo } from "@/dominio/vivo/fase";
import { cargarAula } from "@/lib/aula";
import { crearClienteAdmin } from "@/lib/supabase/admin";

const TABS = [["requisitos", "Requisitos"], ["contenido", "Contenido"], ["comentarios", "Comentarios"], ["notas", "Mis notas"], ["vivo", "En vivo"]] as const;
const NOMBRE_REQ = { quiz: "Quiz", entrega_multimedia: "Entrega de práctica", asistencia_vivo: "Asistencia a vivo", revision_docente: "Revisión docente" } as const;

export default async function PaginaModulo({ params, searchParams }: PageProps<"/aula/[curso]/[modulo]">) {
  const { curso: cursoId, modulo: moduloId } = await params;
  const sp = await searchParams;
  const tab = (typeof sp.tab === "string" ? sp.tab : "requisitos") as (typeof TABS)[number][0];
  const { supabase, uid, modulos, estadoPorModulo, progreso } = await cargarAula(cursoId);
  const mod = modulos.find((m) => m.id === moduloId);
  if (!mod) notFound();
  const estado = estadoPorModulo.get(moduloId)?.estado ?? "bloqueado";
  const ruta = `/aula/${cursoId}/${moduloId}`;
  const idx = modulos.indexOf(mod);
  const siguiente = modulos[idx + 1];

  if (estado === "bloqueado") {
    const anterior = modulos[idx - 1];
    return (
      <Tarjeta className="p-10 text-center">
        <h2 className="mt-3 font-display text-2xl font-semibold">{mod.titulo}</h2>
        <p className="mt-2 text-suave">Se desbloquea cuando completes los requisitos del módulo anterior.</p>
        {anterior && <BotonLink href={`/aula/${cursoId}/${anterior.id}`} className="mt-5">Ir a “{anterior.titulo}”</BotonLink>}
      </Tarjeta>
    );
  }

  const { data: detalle } = await supabase.from("modulos").select("descripcion, contenido_md, recursos, video_asset_id").eq("id", moduloId).single();
  const adjuntos = (detalle?.recursos ?? []) as Recurso[], laminas = adjuntos.filter((r) => r.tipo === "lamina"), recursos = adjuntos.filter((r) => r.tipo !== "lamina");
  // video_assets solo es legible por el staff: el acceso del alumno ya se validó arriba (estado del módulo).
  const asset = detalle?.video_asset_id
    ? ((await crearClienteAdmin().from("video_assets").select("proveedor, playback_id, id_externo, estado").eq("id", detalle.video_asset_id).single()).data as { proveedor: string; playback_id: string | null; id_externo: string | null; estado: string } | null)
    : null;
  let repro: Reproduccion | null = null;
  if (asset?.estado === "listo") repro = await adaptadorVideo(asset.proveedor).reproduccion(asset).catch(() => null);

  const quizIds = mod.requisitos.filter((r) => r.tipo === "quiz").map((r) => r.id);
  const entregaIds = mod.requisitos.filter((r) => r.tipo === "entrega_multimedia").map((r) => r.id);
  const [{ data: preguntas }, { data: historial }, { data: vivos }, comentarios, nota] = await Promise.all([
    quizIds.length ? supabase.from("quiz_preguntas").select("id, requisito_id, enunciado, tipo, opciones, imagen_url").in("requisito_id", quizIds).order("orden") : Promise.resolve({ data: [] }),
    entregaIds.length ? supabase.from("entregas").select("id, requisito_id, intento, estado, feedback, calificacion, creado_en").in("requisito_id", entregaIds).eq("perfil_id", uid).order("intento", { ascending: false }) : Promise.resolve({ data: [] }),
    supabase.from("sesiones_vivo").select("id, titulo, inicia_en, duracion_min, estado, proveedor, modulo_id, grabar, video_id:grabacion_asset_id").eq("curso_id", cursoId).neq("estado", "cancelada").order("inicia_en"),
    tab === "comentarios" ? supabase.from("comentarios_modulo").select("id, contenido, creado_en, perfiles(nombre)").eq("modulo_id", moduloId).order("creado_en", { ascending: false }).limit(50) : Promise.resolve({ data: null }),
    tab === "notas" ? supabase.from("notas_modulo").select("contenido").eq("modulo_id", moduloId).eq("perfil_id", uid).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const videosVivo = (vivos ?? []).flatMap((v) => (v.video_id ? [v.video_id as string] : []));
  const estadoVideo = new Map(videosVivo.length ? ((await crearClienteAdmin().from("video_assets").select("id, estado").in("id", videosVivo)).data ?? []).map((v) => [v.id as string, v.estado as EstadoVideo]) : []);
  const vivosModulo = (vivos ?? [])
    .filter((v) => !v.modulo_id || v.modulo_id === moduloId)
    .map((v) => ({ ...v, fase: faseVivo(v as unknown as SesionVivo, estadoVideo.get(v.video_id) ?? null) }))
    // Un vivo directo sin replay ya no tiene nada para mostrar.
    .filter((v) => v.proveedor !== "directo" || v.fase !== "sin_replay");

  return (
    <div className="space-y-6">
      <Reproductor r={repro} vacio={asset && asset.estado !== "listo" && asset.estado !== "error" ? "El video de este módulo se está procesando. Volvé en unos minutos." : asset ? "No pudimos cargar el video de este módulo." : undefined} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold">{mod.orden}. {mod.titulo}</h2>
          {detalle?.descripcion && <p className="mt-1 text-suave">{detalle.descripcion}</p>}
        </div>
        {estado === "completado" && <Etiqueta color="verde">Módulo completado</Etiqueta>}
        {estado === "vista_previa" && <Etiqueta color="azul">Vista previa</Etiqueta>}
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-borde">
        {TABS.map(([k, t]) => (
          <Link key={k} href={`${ruta}?tab=${k}`} className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm ${tab === k ? "border-primario font-medium" : "border-transparent text-suave hover:text-texto"}`}>
            {t}{k === "vivo" && vivosModulo.some((v) => v.fase === "en_vivo") && <span className="ml-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-electrico" />}
          </Link>
        ))}
      </div>

      {tab === "requisitos" && (
        <div className="space-y-4">
          {typeof sp.error === "string" && <MensajeError mensaje={sp.error} />}
          {!mod.requisitos.some((r) => r.obligatorio) && estado === "disponible" && (
            <Tarjeta className="flex flex-wrap items-center justify-between gap-3 p-5">
              <p className="text-sm text-suave">Este módulo no tiene requisitos obligatorios. Marcalo como completado cuando termines{siguiente ? " y se abre el siguiente" : ""}.</p>
              <form action={completarModulo}>
                <input type="hidden" name="modulo_id" value={moduloId} /><input type="hidden" name="ruta" value={ruta} />
                <BotonEnvio textoCargando="Guardando…">Completar módulo</BotonEnvio>
              </form>
            </Tarjeta>
          )}
          {mod.requisitos.map((r) => {
            const er = estadoRequisito(r, progreso);
            return (
              <Tarjeta key={r.id} className="p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-suave">{NOMBRE_REQ[r.tipo]} · {r.puntos} pts{!r.obligatorio && " · opcional"}</p>
                    <h3 className="font-semibold">{r.titulo}</h3>
                  </div>
                  {er.tipo === "cumplido" && <Etiqueta color="verde">Cumplido</Etiqueta>}
                  {er.tipo === "pendiente_revision" && <Etiqueta color="ambar">En revisión</Etiqueta>}
                  {er.tipo === "rehacer" && <Etiqueta color="rojo">Rehacer</Etiqueta>}
                  {er.tipo === "sin_intentos" && <Etiqueta color="rojo">Sin intentos</Etiqueta>}
                </div>
                {er.tipo === "rehacer" && er.feedback && <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm"><strong>Feedback del docente:</strong> {er.feedback}</p>}
                {r.config.instrucciones && er.tipo !== "cumplido" && <p className="mb-3 whitespace-pre-line text-sm">{r.config.instrucciones}</p>}

                {r.tipo === "quiz" && er.tipo === "por_hacer" && estado !== "vista_previa" && (
                  <QuizRunner requisitoId={r.id} ruta={ruta} puntajeMinimo={r.config.puntaje_minimo ?? 70}
                    preguntas={(preguntas ?? []).filter((p) => p.requisito_id === r.id) as unknown as PreguntaQuiz[]} />
                )}
                {r.tipo === "entrega_multimedia" && (er.tipo === "por_hacer" || er.tipo === "rehacer") && estado !== "vista_previa" && (
                  <SubirEntrega requisitoId={r.id} uid={uid} ruta={ruta} tipos={r.config.tipos} maxArchivos={r.config.max_archivos} maxMb={r.config.max_mb} />
                )}
                {r.tipo === "entrega_multimedia" && (historial ?? []).some((h) => h.requisito_id === r.id) && (
                  <details className="mt-3 text-sm"><summary className="cursor-pointer text-suave">Historial de entregas</summary>
                    <ul className="mt-2 space-y-1">{(historial ?? []).filter((h) => h.requisito_id === r.id).map((h) => (
                      <li key={h.id}>Intento {h.intento}: <strong>{h.estado}</strong>{h.feedback && ` · “${h.feedback}”`}{h.calificacion && ` · ${"★".repeat(h.calificacion)}`}</li>
                    ))}</ul>
                  </details>
                )}
                {r.tipo === "asistencia_vivo" && er.tipo !== "cumplido" && <p className="text-sm text-suave">Se cumple al asistir {r.config.minutos_minimos ?? 1} min o más a un vivo de este módulo. Mirá la pestaña “En vivo”.</p>}
                {r.tipo === "revision_docente" && er.tipo !== "cumplido" && <p className="text-sm text-suave">Tu docente lo marca como cumplido después de revisarte (en clase o en vivo).</p>}
              </Tarjeta>
            );
          })}
          {estado === "completado" && siguiente && <BotonLink href={`/aula/${cursoId}/${siguiente.id}`}>Siguiente módulo →</BotonLink>}
        </div>
      )}

      {tab === "contenido" && (
        <Tarjeta className="space-y-4 p-6">
          {detalle?.contenido_md ? <div className="whitespace-pre-line leading-relaxed">{detalle.contenido_md}</div> : <p className="text-sm text-suave">Sin contenido escrito.</p>}
          {laminas.length > 0 && (
            <div className="flex snap-x gap-3 overflow-x-auto pb-2">
              {laminas.map((r) => (
                <a key={r.url} href={r.url} target="_blank" rel="noreferrer" className="w-[78%] max-w-sm shrink-0 snap-start">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.url} alt={`${r.titulo}. Está escrito también en el texto de la clase.`} width={1080} height={1350} loading="lazy" className="h-auto w-full rounded-xl" />
                </a>
              ))}
            </div>
          )}
          {recursos.length > 0 && (
            <ul className="space-y-1 text-sm">{recursos.map((r) => <li key={r.url}><a className="underline" href={r.url} target="_blank" rel="noreferrer">{r.titulo}</a></li>)}</ul>
          )}
        </Tarjeta>
      )}

      {tab === "comentarios" && (
        <div className="space-y-4">
          <form action={comentar} className="space-y-2">
            <input type="hidden" name="modulo_id" value={moduloId} /><input type="hidden" name="ruta" value={`${ruta}?tab=comentarios`} />
            <AreaTexto name="contenido" placeholder="Preguntá o compartí algo con tus compañeros" required />
            <BotonEnvio textoCargando="Publicando…">Comentar</BotonEnvio>
          </form>
          <ul className="space-y-3">{((comentarios.data ?? []) as unknown as { id: string; contenido: string; creado_en: string; perfiles: { nombre: string } }[]).map((c) => (
            <li key={c.id} className="rounded-xl border border-borde bg-tarjeta p-4 text-sm"><p className="font-medium">{c.perfiles?.nombre}</p><p className="mt-1 whitespace-pre-line">{c.contenido}</p></li>
          ))}</ul>
        </div>
      )}

      {tab === "notas" && (
        <form action={guardarNota} className="space-y-2">
          <input type="hidden" name="modulo_id" value={moduloId} /><input type="hidden" name="ruta" value={`${ruta}?tab=notas`} />
          <AreaTexto name="contenido" defaultValue={(nota.data as { contenido: string } | null)?.contenido ?? ""} className="min-h-60" placeholder="Solo vos ves estas notas" />
          <BotonEnvio>Guardar notas</BotonEnvio>
        </form>
      )}

      {tab === "vivo" && (
        <div className="space-y-3">
          {vivosModulo.length === 0 && <p className="text-sm text-suave">No hay clases en vivo programadas para este módulo.</p>}
          {vivosModulo.map((v) => (
            <Tarjeta key={v.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-medium">{v.titulo} {v.fase === "en_vivo" && <span className="ml-1 rounded-full bg-electrico px-2.5 py-0.5 text-xs font-semibold text-tinta">EN VIVO</span>}</p>
                <p className="text-sm text-suave">{new Date(v.inicia_en).toLocaleString("es-UY", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Montevideo" })} · {v.duracion_min} min</p>
              </div>
              {(v.fase === "en_vivo" || v.fase === "programado") && <BotonLink href={`/aula/${cursoId}/vivo/${v.id}`}>Entrar a la sala</BotonLink>}
              {v.fase === "replay" && <BotonLink variante="secundario" href={`/aula/${cursoId}/vivo/${v.id}/replay`}>Ver replay</BotonLink>}
              {v.fase === "procesando" && <Etiqueta color="ambar">Preparando replay</Etiqueta>}
              {v.fase === "sin_replay" && <Etiqueta>Finalizada</Etiqueta>}
            </Tarjeta>
          ))}
        </div>
      )}
    </div>
  );
}

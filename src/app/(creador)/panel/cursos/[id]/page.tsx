import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import {
  actualizarCurso, crearModulo, crearPregunta, crearRequisito, despublicarCurso, guardarFicha, eliminarModulo, eliminarRequisito, publicarCurso,
actualizarModulo, moverModulo } from "@/acciones/creador";
import { adaptadorVideo } from "@/adaptadores/video";
import { SubirVideo } from "@/componentes/creador/SubirVideo";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { CamposCurso, SELECT_RUBROS, type RubroConCategorias, type ValoresCurso } from "@/componentes/creador/FormularioCurso";
import { AreaTexto, Boton, Campo, Encabezado, Etiqueta, Input, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { CamposFicha } from "@/componentes/creador/CamposFicha";
import { normalizarFicha } from "@/dominio/ficha";
import { normalizarRedes } from "@/dominio/redes";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const TIPOS = {
  quiz: "Quiz",
  entrega_multimedia: "Entrega de foto/video",
  asistencia_vivo: "Asistencia a vivo",
  revision_docente: "Revisión docente",
} as const;

interface Pregunta { id: string; enunciado: string; opciones: { id: string; texto: string }[]; orden: number }
interface Requisito {
  id: string; tipo: keyof typeof TIPOS; titulo: string; obligatorio: boolean; puntos: number; orden: number;
  config: Record<string, unknown>; quiz_preguntas: Pregunta[];
}
interface Modulo {
  id: string; orden: number; titulo: string; descripcion: string | null; contenido_md: string | null; es_vista_previa: boolean; video_asset_id: string | null; video_assets: { estado: string } | null;
  requisitos_modulo: Requisito[];
}
interface Curso extends ValoresCurso {
  id: string; titulo: string; slug: string; estado: "borrador" | "en_revision" | "publicado" | "archivado";
  academias: { id: string; slug: string; nombre: string; verificada: boolean; redes: unknown } | null;
  ficha: unknown;
  modulos: Modulo[];
}

function resumenConfig(r: Requisito) {
  const c = r.config;
  if (r.tipo === "quiz") return `Mínimo ${c.puntaje_minimo ?? 70}%${c.intentos_max ? ` · ${c.intentos_max} intentos` : ""} · ${r.quiz_preguntas.length} preguntas`;
  if (r.tipo === "asistencia_vivo") return `Mínimo ${c.minutos_minimos ?? 30} minutos en vivo`;
  return typeof c.instrucciones === "string" ? c.instrucciones : "";
}

export default async function EditarCurso({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const supabase = await crearClienteServidor();
  const [{ data }, { data: rubros }] = await Promise.all([
    supabase
      .from("cursos")
      .select(
        "id, titulo, slug, subtitulo, descripcion, rubro_id, categoria_id, nivel, modelo_acceso, precio_centavos, moneda, beneficios_compra, desbloqueo_secuencial, portada_url, estado, ficha, academias(id, slug, nombre, verificada, redes), modulos(id, orden, titulo, descripcion, contenido_md, es_vista_previa, video_asset_id, video_assets(estado), requisitos_modulo(id, tipo, titulo, obligatorio, puntos, orden, config, quiz_preguntas(id, enunciado, opciones, orden)))",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("rubros").select(SELECT_RUBROS).eq("activo", true).order("orden"),
  ]);
  if (!data) notFound();
  const curso = data as unknown as Curso;
  const modulos = [...curso.modulos].sort((a, b) => a.orden - b.orden);
  const subidas = adaptadorVideo().admiteSubidas;
  const estado = { borrador: ["Borrador", "stone"], en_revision: ["En revisión", "azul"], publicado: ["Publicado", "verde"], archivado: ["Archivado", "rojo"] } as const;

  return (
    <>
      <Encabezado
        titulo={curso.titulo}
        subtitulo={curso.academias?.nombre}
        accion={
          <div className="flex flex-wrap items-center gap-3">
            <Link href={`/panel/cursos/${curso.id}/material`} className="inline-flex min-h-11 items-center text-sm underline">Guion y láminas</Link>
            <Etiqueta color={estado[curso.estado][1]}>{estado[curso.estado][0]}</Etiqueta>
            {curso.estado === "publicado" && curso.academias && (
              <Link href={`/a/${curso.academias.slug}/${curso.slug}`} className="text-sm underline">Ver ficha</Link>
            )}
            {curso.estado === "borrador" || curso.estado === "archivado" ? (
              <form action={publicarCurso}>
                <input type="hidden" name="curso_id" value={curso.id} />
                <BotonEnvio textoCargando="Enviando…">{curso.academias?.verificada ? "Publicar" : "Enviar a revisión"}</BotonEnvio>
              </form>
            ) : (
              <form action={despublicarCurso}>
                <input type="hidden" name="curso_id" value={curso.id} />
                <BotonEnvio variante="secundario" textoCargando="…">Pasar a borrador</BotonEnvio>
              </form>
            )}
          </div>
        }
      />
      <Avisos sp={sp} />

      <div className="space-y-8">
        <details className="group">
          <summary className="cursor-pointer select-none text-sm font-medium text-suave group-open:mb-3">Datos del curso</summary>
          <Tarjeta className="p-6">
            <form action={actualizarCurso} className="space-y-6">
              <input type="hidden" name="curso_id" value={curso.id} />
              <CamposCurso rubros={(rubros ?? []) as RubroConCategorias[]} v={curso} />
              <BotonEnvio>Guardar cambios</BotonEnvio>
            </form>
          </Tarjeta>
        </details>

        <details className="group">
          <summary className="cursor-pointer select-none text-sm font-medium text-suave group-open:mb-3">Ficha para quien está por inscribirse</summary>
          <Tarjeta className="p-6">
            <p className="mb-5 text-sm text-suave">
              Contá para quién es, qué van a lograr y cuándo empieza. Lo que dejes vacío no se muestra.
              {curso.academias && !normalizarRedes(curso.academias.redes).whatsapp && <> Para sumar el botón de consultas, <Link className="underline" href={`/panel/academia/${curso.academias.id}/redes`}>cargá el WhatsApp de tu academia</Link>.</>}
            </p>
            <form action={guardarFicha} className="space-y-6">
              <input type="hidden" name="curso_id" value={curso.id} />
              <CamposFicha v={normalizarFicha(curso.ficha)} />
              <BotonEnvio>Guardar ficha</BotonEnvio>
            </form>
          </Tarjeta>
        </details>

        <section id="modulos" className="space-y-4">
          <h2 className="text-lg font-semibold">Módulos</h2>
          {modulos.length === 0 && <Vacio titulo="Sin módulos" texto="Agregá el primero abajo. Cada módulo se desbloquea al cumplir los requisitos del anterior." />}
          {modulos.map((m, i) => (
            <Tarjeta key={m.id} id={`modulo-${m.id}`} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">
                    <span className="mr-2 text-suave">{m.orden}.</span>
                    {m.titulo}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {m.es_vista_previa && <Etiqueta color="azul">Vista previa gratis</Etiqueta>}
                    {m.video_assets && m.video_assets.estado !== "listo" ? <Etiqueta color={m.video_assets.estado === "error" ? "rojo" : "ambar"}>{m.video_assets.estado === "error" ? "Falló el video" : "Procesando video"}</Etiqueta> : m.video_asset_id ? <Etiqueta>Con video</Etiqueta> : <Etiqueta color="ambar">Sin video</Etiqueta>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <form action={moverModulo} className="flex gap-1">
                    <input type="hidden" name="curso_id" value={curso.id} />
                    <input type="hidden" name="modulo_id" value={m.id} />
                    <Boton variante="fantasma" name="hacia" value="arriba" disabled={i === 0} aria-label={`Subir ${m.titulo}`}>↑</Boton>
                    <Boton variante="fantasma" name="hacia" value="abajo" disabled={i === modulos.length - 1} aria-label={`Bajar ${m.titulo}`}>↓</Boton>
                  </form>
                  <form action={eliminarModulo}>
                    <input type="hidden" name="curso_id" value={curso.id} />
                    <input type="hidden" name="modulo_id" value={m.id} />
                    <Boton variante="fantasma" className="text-red-700">Eliminar</Boton>
                  </form>
                </div>
              </div>
              {subidas && <SubirVideo modulo={m.id} tiene={Boolean(m.video_asset_id)} />}
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-medium underline">Editar módulo</summary>
                <form action={actualizarModulo} className="mt-3 space-y-4">
                  <input type="hidden" name="curso_id" value={curso.id} />
                  <input type="hidden" name="modulo_id" value={m.id} />
                  <Campo etiqueta="Título"><Input name="titulo" required maxLength={120} defaultValue={m.titulo} /></Campo>
                  <Campo etiqueta="Descripción"><Input name="descripcion" maxLength={2000} defaultValue={m.descripcion ?? ""} /></Campo>
                  <Campo etiqueta="Contenido"><AreaTexto name="contenido_md" defaultValue={m.contenido_md ?? ""} /></Campo>
                  <Campo etiqueta="URL de un video nuevo (opcional)" ayuda="Pegá un enlace de YouTube, de Vimeo o de un archivo .mp4. Si lo dejás vacío, se mantiene el video actual."><Input name="video_url" type="url" placeholder="https://youtu.be/…" /></Campo>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="es_vista_previa" defaultChecked={m.es_vista_previa} /> Vista previa gratis (se ve sin comprar)</label>
                  <BotonEnvio>Guardar módulo</BotonEnvio>
                </form>
              </details>

              <div className="mt-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-widest text-suave">Requisitos para desbloquear el siguiente</p>
                {m.requisitos_modulo.length === 0 && <p className="text-sm text-suave">Sin requisitos: el alumno lo marca como completado.</p>}
                {[...m.requisitos_modulo].sort((a, b) => a.orden - b.orden).map((r) => (
                  <div key={r.id} id={`req-${r.id}`} className="rounded-lg border border-borde p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium">
                          {r.titulo} <span className="font-normal text-suave">· {TIPOS[r.tipo]} · {r.puntos} pts{r.obligatorio ? "" : " · opcional"}</span>
                        </p>
                        <p className="text-xs text-suave">{resumenConfig(r)}</p>
                      </div>
                      <form action={eliminarRequisito}>
                        <input type="hidden" name="curso_id" value={curso.id} />
                        <input type="hidden" name="requisito_id" value={r.id} />
                        <button className="text-xs text-red-700 hover:underline">Quitar</button>
                      </form>
                    </div>
                    {r.tipo === "quiz" && (
                      <div className="mt-3 space-y-2">
                        {[...r.quiz_preguntas].sort((a, b) => a.orden - b.orden).map((q, i) => (
                          <div key={q.id} className="rounded bg-stone-50 p-2 text-sm">
                            <p className="font-medium">{i + 1}. {q.enunciado}</p>
                            <p className="text-xs text-suave">{q.opciones.map((o) => `${o.id}) ${o.texto}`).join(" · ")}</p>
                          </div>
                        ))}
                        <details>
                          <summary className="cursor-pointer text-sm underline">Agregar pregunta</summary>
                          <form action={crearPregunta} className="mt-2 space-y-2">
                            <input type="hidden" name="curso_id" value={curso.id} />
                            <input type="hidden" name="requisito_id" value={r.id} />
                            <Input name="enunciado" required placeholder="¿Qué número de peine se usa para…?" />
                            <AreaTexto name="opciones" required placeholder={"a) Peine 1\nb) Peine 2\nc) Peine 3"} />
                            <Input name="correctas" required placeholder="Correctas, ej: a  (o a,c si hay varias)" />
                            <BotonEnvio variante="secundario">Guardar pregunta</BotonEnvio>
                          </form>
                        </details>
                      </div>
                    )}
                  </div>
                ))}

                <details>
                  <summary className="cursor-pointer text-sm font-medium underline">Agregar requisito</summary>
                  <form action={crearRequisito} className="mt-3 grid gap-3 rounded-lg bg-stone-50 p-4 md:grid-cols-2">
                    <input type="hidden" name="curso_id" value={curso.id} />
                    <input type="hidden" name="modulo_id" value={m.id} />
                    <Campo etiqueta="Tipo">
                      <Selector name="tipo" defaultValue="quiz">
                        {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </Selector>
                    </Campo>
                    <Campo etiqueta="Título">
                      <Input name="titulo" required placeholder="Ej: Subí tu primer degradado" />
                    </Campo>
                    <Campo etiqueta="Puntos de reputación">
                      <Input name="puntos" type="number" min={0} max={1000} defaultValue={10} />
                    </Campo>
                    <label className="flex items-center gap-2 self-end pb-2 text-sm">
                      <input type="checkbox" name="obligatorio" defaultChecked /> Obligatorio
                    </label>
                    <Campo etiqueta="Puntaje mínimo % (quiz)">
                      <Input name="puntaje_minimo" type="number" min={0} max={100} placeholder="70" />
                    </Campo>
                    <Campo etiqueta="Intentos máximos (quiz)">
                      <Input name="intentos_max" type="number" min={1} placeholder="Sin límite" />
                    </Campo>
                    <Campo etiqueta="Minutos mínimos (asistencia a vivo)">
                      <Input name="minutos_minimos" type="number" min={1} placeholder="30" />
                    </Campo>
                    <Campo etiqueta="Instrucciones (entrega o revisión)">
                      <AreaTexto name="instrucciones" className="min-h-10" placeholder="Foto de frente y de perfil, con buena luz" />
                    </Campo>
                    <div className="md:col-span-2">
                      <BotonEnvio>Agregar requisito</BotonEnvio>
                    </div>
                  </form>
                </details>
              </div>
            </Tarjeta>
          ))}

          <Tarjeta className="p-6">
            <h3 className="mb-4 font-medium">Nuevo módulo</h3>
            <form action={crearModulo} className="space-y-4">
              <input type="hidden" name="curso_id" value={curso.id} />
              <Campo etiqueta="Título">
                <Input name="titulo" required maxLength={120} placeholder="Ej: Herramientas y sección del cabello" />
              </Campo>
              <Campo etiqueta="Descripción">
                <Input name="descripcion" maxLength={2000} />
              </Campo>
              <Campo etiqueta="URL del video" ayuda={subidas ? "Pegá un enlace de YouTube, de Vimeo o de un archivo .mp4, o dejalo vacío: después de agregar el módulo podés subir el archivo." : "Pegá un enlace de YouTube, de Vimeo o de un archivo .mp4. En YouTube, subilo como “No listado”."}>
                <Input name="video_url" type="url" placeholder="https://youtu.be/…" />
              </Campo>
              <Campo etiqueta="Contenido (Markdown)">
                <AreaTexto name="contenido_md" placeholder="Notas, materiales, pasos…" />
              </Campo>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="es_vista_previa" /> Vista previa gratis (se ve sin comprar)
              </label>
              <BotonEnvio textoCargando="Agregando…">Agregar módulo</BotonEnvio>
            </form>
          </Tarjeta>
        </section>
      </div>
    </>
  );
}

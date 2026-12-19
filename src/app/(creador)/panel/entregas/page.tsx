import { revisarEntrega } from "@/acciones/creador";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";
import { AreaTexto, Encabezado, Etiqueta, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";

interface Archivo { path: string; mime?: string; bytes?: number }
interface Entrega {
  id: string; intento: number; estado: "pendiente" | "aprobado" | "rehacer"; comentario_alumno: string | null; archivos: Archivo[];
  feedback: string | null; calificacion: number | null; creado_en: string; revisado_en: string | null;
  perfiles: { nombre: string } | null;
  requisitos_modulo: { titulo: string; config: { instrucciones?: string }; modulos: { titulo: string; cursos: { titulo: string } } };
}

const SELECT =
  "id, intento, estado, comentario_alumno, archivos, feedback, calificacion, creado_en, revisado_en, perfiles!entregas_perfil_id_fkey(nombre), requisitos_modulo!inner(titulo, config, modulos!inner(titulo, cursos!inner(titulo, academia_id)))";

const fecha = (iso: string) => new Date(iso).toLocaleString("es-UY", { dateStyle: "short", timeStyle: "short" });

export default async function EntregasPanel({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { supabase, academia } = await contextoConAcademia(primerValor(sp.academia));

  const [{ data: pend }, { data: rev }] = await Promise.all([
    supabase.from("entregas").select(SELECT).eq("estado", "pendiente").eq("requisitos_modulo.modulos.cursos.academia_id", academia.id).order("creado_en"),
    supabase.from("entregas").select(SELECT).neq("estado", "pendiente").eq("requisitos_modulo.modulos.cursos.academia_id", academia.id).order("revisado_en", { ascending: false }).limit(10),
  ]);
  const pendientes = (pend ?? []) as unknown as Entrega[];
  const revisadas = (rev ?? []) as unknown as Entrega[];

  // URLs firmadas (1 hora) para ver las evidencias privadas
  const rutas = pendientes.flatMap((e) => e.archivos.map((a) => a.path.replace(/^entregas\//, "")));
  const firmadas = new Map<string, string>();
  if (rutas.length) {
    const { data } = await supabase.storage.from("entregas").createSignedUrls(rutas, 3600);
    (data ?? []).forEach((f) => f.signedUrl && f.path && firmadas.set(f.path, f.signedUrl));
  }

  return (
    <>
      <Encabezado titulo="Entregas por revisar" subtitulo={`${pendientes.length} pendientes en ${academia.nombre}`} />
      <Avisos sp={sp} />
      {pendientes.length === 0 ? (
        <Vacio titulo="No hay entregas pendientes" texto="Cuando un alumno suba su práctica, aparece acá para que la apruebes o le pidas rehacerla." />
      ) : (
        <div className="space-y-6">
          {pendientes.map((e) => (
            <Tarjeta key={e.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{e.perfiles?.nombre ?? "Alumno"} · {e.requisitos_modulo.titulo}</p>
                  <p className="text-sm text-suave">
                    {e.requisitos_modulo.modulos.cursos.titulo} › {e.requisitos_modulo.modulos.titulo} · intento {e.intento} · {fecha(e.creado_en)}
                  </p>
                </div>
                <Etiqueta color="ambar">Pendiente</Etiqueta>
              </div>
              {e.requisitos_modulo.config?.instrucciones && <p className="mt-2 text-xs text-suave">Consigna: {e.requisitos_modulo.config.instrucciones}</p>}
              {e.comentario_alumno && <p className="mt-3 rounded-lg bg-stone-50 p-3 text-sm">“{e.comentario_alumno}”</p>}

              <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
                {e.archivos.map((a) => {
                  const url = firmadas.get(a.path.replace(/^entregas\//, ""));
                  if (!url) return <p key={a.path} className="text-xs text-suave">No se pudo cargar {a.path}</p>;
                  return a.mime?.startsWith("video/") ? (
                    <video key={a.path} src={url} controls className="aspect-square w-full rounded-lg bg-black object-contain" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <a key={a.path} href={url} target="_blank" rel="noreferrer"><img src={url} alt="Evidencia" className="aspect-square w-full rounded-lg object-cover" /></a>
                  );
                })}
              </div>

              <form action={revisarEntrega} className="mt-4 space-y-3">
                <input type="hidden" name="entrega_id" value={e.id} />
                <input type="hidden" name="academia_id" value={academia.id} />
                <AreaTexto name="feedback" placeholder="Feedback para el alumno (obligatorio si pedís rehacer)" />
                <div className="flex flex-wrap items-center gap-2">
                  <Selector name="calificacion" defaultValue="" className="w-40">
                    <option value="">Sin calificación</option>
                    {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
                  </Selector>
                  <BotonEnvio name="estado" value="aprobado" textoCargando="Enviando…">Aprobar</BotonEnvio>
                  <BotonEnvio name="estado" value="rehacer" variante="secundario" textoCargando="Enviando…">Pedir rehacer</BotonEnvio>
                </div>
              </form>
            </Tarjeta>
          ))}
        </div>
      )}

      {revisadas.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-lg font-semibold">Revisadas recientemente</h2>
          <div className="divide-y divide-borde rounded-xl border border-borde bg-tarjeta">
            {revisadas.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                <div>
                  <p className="font-medium">{e.perfiles?.nombre ?? "Alumno"} · {e.requisitos_modulo.titulo}</p>
                  {e.feedback && <p className="text-suave">{e.feedback}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {e.calificacion && <span className="text-amber-600">{"★".repeat(e.calificacion)}</span>}
                  <Etiqueta color={e.estado === "aprobado" ? "verde" : "rojo"}>{e.estado === "aprobado" ? "Aprobada" : "Rehacer"}</Etiqueta>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

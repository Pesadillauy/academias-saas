import { VisorHistorias, type Historia } from "@/componentes/red/VisorHistorias";
import { mezclar } from "@/dominio/gustos";
import { misGustos } from "@/lib/gustos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { haceCuanto } from "@/dominio/fecha";
import { buscarPista } from "@/lib/pistas";

type Medio = {
  id: string; autor: string; titulo: string; tipo: "historia" | "toma"; archivo: string; estado: string; creado: string; visible_desde: string | null;
  musica: string | null; lugar: string | null; enlace: string | null; etiqueta: string | null; perfiles: { nombre: string; avatar_url: string | null } | null;
};

const UN_DIA = 86400000;

/**
 * `circulos`: lo publicado en el último día, agrupado por persona y con lo propio primero, aunque siga en revisión.
 * `tomas`: todas las tomas publicadas, para Explorar.
 * En los dos van primero las de sus rubros y las de quienes sigue.
 */
export async function Historias({ uid, modo, nombre, foto, publicar = "" }: { uid: string; modo: "circulos" | "tomas"; nombre?: string; foto?: string | null; publicar?: string }) {
  const db = await crearClienteServidor();
  let consulta = db.from("red_medios")
    .select("id,autor,titulo,tipo,archivo,estado,creado,visible_desde,musica,lugar,enlace,etiqueta,perfiles(nombre,avatar_url)")
    .order("creado", { ascending: false }).limit(60);
  consulta = modo === "tomas" ? consulta.eq("tipo", "toma").eq("estado", "visible") : consulta.or(`estado.eq.visible,and(estado.eq.pendiente,autor.eq.${uid})`);
  const { data } = await consulta.returns<Medio[]>();
  const ahora = new Date().getTime();
  let vigentes = (data ?? []).filter((m) => modo === "tomas" || m.estado === "pendiente" || ahora - Date.parse(m.visible_desde ?? m.creado) < UN_DIA);
  if (modo === "tomas" && !vigentes.length) return null;
  const delGusto = await autoresDelGusto(db, uid, [...new Set(vigentes.map((m) => m.autor))]);
  if (modo === "tomas") vigentes = mezclar(vigentes, (m) => delGusto.has(m.autor)).slice(0, 12);
  const { data: urls } = !vigentes.length ? { data: [] } : await db.storage.from("red-medios").createSignedUrls(vigentes.map((m) => m.archivo), 3600);

  const grupos = new Map<string, Historia[]>();
  vigentes.forEach((m, i) => {
    const url = urls?.[i]?.signedUrl;
    if (!url) return;
    const h: Historia = {
      id: m.id, url, video: !m.archivo.endsWith(".webp"), titulo: m.titulo, tipo: m.tipo, revision: m.estado === "pendiente", hace: haceCuanto(m.creado, ahora),
      musica: buscarPista(m.musica) ?? null, lugar: m.lugar || null, enlace: m.enlace || null, etiqueta: m.etiqueta || null,
      autor: m.autor, nombre: m.perfiles?.nombre || "Miembro", foto: m.perfiles?.avatar_url ?? null, propia: m.autor === uid,
    };
    // En Explorar cada toma es una tarjeta; en los círculos, una por persona y de la más vieja a la más nueva.
    const clave = modo === "tomas" ? m.id : m.autor;
    grupos.set(clave, [h, ...(grupos.get(clave) ?? [])]);
  });
  const todos = [...grupos.values()];
  const lista = modo === "tomas" ? todos : [...todos.filter(([h]) => h.propia), ...mezclar(todos.filter(([h]) => !h.propia), ([h]) => delGusto.has(h.autor))];
  return <VisorHistorias grupos={lista} modo={modo} yo={{ nombre: nombre ?? "", foto: foto ?? null }} publicar={publicar} />;
}

/** De esos autores, a quiénes sigue y quiénes trabajan en los rubros que le interesan. */
async function autoresDelGusto(db: Awaited<ReturnType<typeof crearClienteServidor>>, uid: string, autores: string[]): Promise<Set<string>> {
  const gustos = await misGustos();
  if (!gustos.length || !autores.length) return new Set();
  const [{ data: seguidos }, { data: personas }, { data: rubros }] = await Promise.all([
    db.from("red_seguidores").select("destino").eq("actor", uid).in("destino", autores),
    db.rpc("rubro_de_personas", { p_personas: autores }),
    db.from("rubros").select("id").in("slug", gustos),
  ]);
  const mios = new Set((rubros ?? []).map((r) => r.id));
  return new Set([
    ...(seguidos ?? []).map((s) => s.destino as string),
    ...((personas ?? []) as { perfil_id: string; rubro_id: string }[]).filter((p) => mios.has(p.rubro_id)).map((p) => p.perfil_id),
  ]);
}

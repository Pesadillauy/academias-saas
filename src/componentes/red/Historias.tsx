import { VisorHistorias, type Historia } from "@/componentes/red/VisorHistorias";
import { mezclar } from "@/dominio/gustos";
import { misGustos } from "@/lib/gustos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { haceCuanto } from "@/dominio/fecha";
import { buscarPista } from "@/lib/pistas";

type Medio = {
  id: string; autor: string; titulo: string; tipo: "historia" | "toma"; archivo: string; estado: string; creado: string; visible_desde: string | null;
  musica: string | null; lugar: string | null; enlace: string | null; etiqueta: string | null; destacada?: string | null; perfiles: { nombre: string; avatar_url: string | null } | null;
};
type Db = Awaited<ReturnType<typeof crearClienteServidor>>;
const SELECT_MEDIO = "id,autor,titulo,tipo,archivo,estado,creado,visible_desde,musica,lugar,enlace,etiqueta,destacada,perfiles!red_medios_autor_fkey(nombre,avatar_url)";

const UN_DIA = 86400000;

/**
 * `circulos`: lo publicado en el último día, agrupado por persona y con lo propio primero, aunque siga en revisión.
 * `tomas`: todas las tomas publicadas, para Explorar.
 * En los dos van primero las de sus rubros y las de quienes sigue.
 */
export async function Historias({ uid, modo, nombre, foto, publicar = "" }: { uid: string; modo: "circulos" | "tomas"; nombre?: string; foto?: string | null; publicar?: string }) {
  const db = await crearClienteServidor();
  let consulta = db.from("red_medios")
    .select(SELECT_MEDIO)
    .order("creado", { ascending: false }).limit(60);
  consulta = modo === "tomas" ? consulta.eq("tipo", "toma").eq("estado", "visible") : consulta.or(`estado.eq.visible,and(estado.eq.pendiente,autor.eq.${uid})`);
  // Las destacadas siguen visibles después de un día: acá solo van las del momento.
  if (modo === "circulos") consulta = consulta.or(`visible_desde.gte.${new Date(new Date().getTime() - UN_DIA).toISOString()},estado.eq.pendiente`);
  const { data } = await consulta.returns<Medio[]>();
  const ahora = new Date().getTime();
  let vigentes = (data ?? []).filter((m) => modo === "tomas" || m.estado === "pendiente" || ahora - Date.parse(m.visible_desde ?? m.creado) < UN_DIA);
  if (modo === "tomas" && !vigentes.length) return null;
  const delGusto = await autoresDelGusto(db, uid, [...new Set(vigentes.map((m) => m.autor))]);
  if (modo === "tomas") vigentes = mezclar(vigentes, (m) => delGusto.has(m.autor)).slice(0, 12);
  const grupos = new Map<string, Historia[]>();
  for (const h of await armarHistorias(db, uid, vigentes)) {
    // En Explorar cada toma es una tarjeta; en los círculos, una por persona y de la más vieja a la más nueva.
    const clave = modo === "tomas" ? h.id : h.autor;
    grupos.set(clave, [h, ...(grupos.get(clave) ?? [])]);
  }
  const todos = [...grupos.values()];
  const lista = modo === "tomas" ? todos : [...todos.filter(([h]) => h.propia), ...sinVerPrimero(mezclar(todos.filter(([h]) => !h.propia), ([h]) => delGusto.has(h.autor)))];
  return <VisorHistorias grupos={lista} modo={modo} yo={{ nombre: nombre ?? "", foto: foto ?? null }} publicar={publicar} />;
}

const sinVerPrimero = (grupos: Historia[][]) => {
  const vistos = (g: Historia[]) => g.every((h) => h.vista);
  return [...grupos.filter((g) => !vistos(g)), ...grupos.filter(vistos)];
};

/** Historias que alguien dejó fijas en su perfil, agrupadas por nombre. */
export async function Destacadas({ uid, perfil }: { uid: string; perfil: string }) {
  const db = await crearClienteServidor();
  const { data } = await db.from("red_medios").select(SELECT_MEDIO).match({ autor: perfil, tipo: "historia", estado: "visible" })
    .not("destacada", "is", null).order("creado").limit(200).returns<Medio[]>();
  const grupos = new Map<string, Historia[]>();
  const nombres = new Map((data ?? []).map((m) => [m.id, m.destacada!]));
  for (const h of await armarHistorias(db, uid, data ?? [])) {
    const nombre = nombres.get(h.id)!;
    grupos.set(nombre, [...(grupos.get(nombre) ?? []), h]);
  }
  if (!grupos.size && uid !== perfil) return null;
  return <VisorHistorias grupos={[...grupos.values()]} titulos={[...grupos.keys()]} modo="destacadas" yo={{ nombre: "", foto: null }} publicar={uid === perfil ? "/perfil/editar/destacadas" : ""} />;
}

async function armarHistorias(db: Db, uid: string, medios: Medio[]): Promise<Historia[]> {
  if (!medios.length) return [];
  const [{ data: urls }, { data: vistas }] = await Promise.all([
    db.storage.from("red-medios").createSignedUrls(medios.map((m) => m.archivo), 3600),
    db.from("red_vistas").select("medio,reaccion").eq("actor", uid).in("medio", medios.map((m) => m.id)),
  ]);
  const ahora = new Date().getTime();
  return medios.flatMap((m, i): Historia[] => {
    const url = urls?.[i]?.signedUrl;
    if (!url) return [];
    const vista = vistas?.find((v) => v.medio === m.id);
    return [{
      id: m.id, url, video: !m.archivo.endsWith(".webp"), titulo: m.titulo, tipo: m.tipo, revision: m.estado === "pendiente", hace: haceCuanto(m.creado, ahora),
      musica: buscarPista(m.musica) ?? null, lugar: m.lugar || null, enlace: m.enlace || null, etiqueta: m.etiqueta || null,
      autor: m.autor, nombre: m.perfiles?.nombre || "Miembro", foto: m.perfiles?.avatar_url ?? null, propia: m.autor === uid, vista: !!vista, reaccion: vista?.reaccion ?? null,
    }];
  });
}

/** De esos autores, a quiénes sigue y quiénes trabajan en los rubros que le interesan. */
async function autoresDelGusto(db: Db, uid: string, autores: string[]): Promise<Set<string>> {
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

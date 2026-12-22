import "server-only";
import type { Reserva } from "@/dominio/mentoria";
import { crearClienteServidor } from "@/lib/supabase/servidor";

type Db = Awaited<ReturnType<typeof crearClienteServidor>>;
export interface Persona { id: string; nombre: string | null; usuario: string | null; avatar_url: string | null; oficio?: string | null }
export interface Oferta {
  id: string; docente_id: string; descripcion: string; duracion_min: number; precio_centavos: number; moneda: string;
  perfiles: Persona | null;
  academias: { slug: string; nombre: string; estado: string; datos_vendedor: unknown; academias_rubros: { rubros: { slug: string; nombre: string } | null }[] } | null;
}
const SELECT_OFERTA = "id, docente_id, descripcion, duracion_min, precio_centavos, moneda, perfiles(id, nombre, usuario, avatar_url, oficio), academias!inner(slug, nombre, estado, datos_vendedor, academias_rubros(rubros(slug, nombre)))";

export interface FilaReserva extends Reserva {
  id: string; docente_id: string; alumno_id: string; orden_id: string; pedido: string; devolucion: string | null; motivo: string | null;
  docente: Persona | null; alumno: Persona | null;
  ordenes?: { moneda: string; monto_centavos: number; url_checkout: string | null; estado: string } | null;
}
const SELECT_RESERVA = "id, docente_id, alumno_id, orden_id, estado, inicia_en, termina_en, vence_en, pedido, devolucion, motivo, docente_entro_en, alumno_entro_en, docente:perfiles!docente_id(id, nombre, usuario, avatar_url), alumno:perfiles!alumno_id(id, nombre, usuario, avatar_url)";

/** Ofertas activas. Si falta la migración 0035 devuelve una lista vacía y nada se dibuja. */
export async function ofertasMentoria(db: Db, filtro: { docente?: string; academiaId?: string } = {}): Promise<Oferta[]> {
  let q = db.from("mentorias").select(SELECT_OFERTA).eq("activa", true).eq("academias.estado", "activa").order("creado_en").limit(100);
  if (filtro.docente) q = q.eq("docente_id", filtro.docente);
  if (filtro.academiaId) q = q.eq("academia_id", filtro.academiaId);
  return ((await q).data ?? []) as unknown as Oferta[];
}

export async function ofertaMentoria(db: Db, id: string): Promise<Oferta | null> {
  const [{ data }, { data: vigente }] = await Promise.all([
    db.from("mentorias").select(SELECT_OFERTA).eq("id", id).maybeSingle(),
    db.rpc("mentoria_vigente", { p_mentoria: id }),
  ]);
  return vigente ? (data as unknown as Oferta | null) : null;
}

export async function huecos(db: Db, de: { mentoria: string } | { reserva: string }): Promise<string[]> {
  const { data } = "mentoria" in de
    ? await db.rpc("mentoria_huecos", { p_mentoria: de.mentoria }).limit(1000)
    : await db.rpc("mentoria_huecos_reserva", { p_reserva: de.reserva }).limit(1000);
  return ((data ?? []) as { inicia_en: string }[]).map((h) => h.inicia_en);
}

export async function reservasDe(db: Db, uid: string, rol: "alumno" | "docente"): Promise<FilaReserva[]> {
  const { data } = await db.from("mentoria_reservas").select(SELECT_RESERVA).eq(`${rol}_id`, uid).neq("estado", "cancelada").order("inicia_en", { ascending: false }).limit(100);
  return (data ?? []) as unknown as FilaReserva[];
}

export async function reservaPorId(db: Db, id: string, uid: string): Promise<FilaReserva | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  // La orden solo la lee quien la pagó: al docente le llega vacía. El admin entra por /admin.
  const { data } = await db.from("mentoria_reservas").select(`${SELECT_RESERVA}, ordenes(moneda, monto_centavos, url_checkout, estado)`).eq("id", id).or(`alumno_id.eq.${uid},docente_id.eq.${uid}`).maybeSingle();
  return data as unknown as FilaReserva | null;
}

export interface Archivo { ruta: string; url: string; video: boolean }
export async function archivosReserva(db: Db, id: string): Promise<Archivo[]> {
  const { data } = await db.storage.from("mentorias").list(id, { limit: 10, sortBy: { column: "created_at", order: "asc" } });
  if (!data?.length) return [];
  const rutas = data.map((f) => `${id}/${f.name}`);
  const { data: firmadas } = await db.storage.from("mentorias").createSignedUrls(rutas, 7200);
  return rutas.flatMap((ruta, i) => (firmadas?.[i]?.signedUrl ? [{ ruta, url: firmadas[i].signedUrl, video: (data[i].metadata as { mimetype?: string } | null)?.mimetype?.startsWith("video/") ?? false }] : []));
}

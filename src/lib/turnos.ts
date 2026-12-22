import "server-only";
import { normalizarLocal } from "@/dominio/ficha-local";
import type { EstadoTurno } from "@/dominio/turnos";
import type { crearClienteServidor } from "@/lib/supabase/servidor";

type Db = Awaited<ReturnType<typeof crearClienteServidor>>;
interface PerfilDuenio { id: string; nombre: string; usuario: string | null; avatar_url: string | null; local_fisico: unknown }
interface AcademiaDuenia { id: string; nombre: string; slug: string; logo_url: string | null; local_fisico: unknown }
export interface Duenio { perfiles: PerfilDuenio | null; academias: AcademiaDuenia | null }
export const SELECT_DUENIO = "perfiles(id,nombre,usuario,avatar_url,local_fisico),academias(id,nombre,slug,logo_url,local_fisico)";

/** De quién es una agenda: nombre, foto, enlace a su página y dónde atiende. */
export function duenio({ perfiles: p, academias: a }: Duenio) {
  return {
    nombre: a?.nombre ?? (p?.nombre || "Profesional"), foto: a ? a.logo_url : (p?.avatar_url ?? null),
    href: a ? "/a/" + a.slug : "/perfil/" + (p?.usuario || p?.id), local: normalizarLocal((a ?? p)?.local_fisico),
  };
}

export interface Turno {
  id: string; servicio: string; precio_centavos: number | null; moneda: string; inicia: string; termina: string; estado: EstadoTurno; nota: string | null; motivo: string | null;
  cliente_nombre: string | null; cancelado_por: string | null; cliente: string | null;
  perfiles: { id: string; nombre: string; usuario: string | null; avatar_url: string | null } | null;
  turnos_agendas: { id: string; zona: string } & Duenio;
}
export const SELECT_TURNO = `id,servicio,precio_centavos,moneda,inicia,termina,estado,nota,motivo,cliente_nombre,cancelado_por,cliente,perfiles!turnos_cliente_fkey(id,nombre,usuario,avatar_url),turnos_agendas(id,zona,${SELECT_DUENIO})`;

export interface AgendaPropia extends Duenio { id: string; zona: string; activa: boolean; academia_id: string | null }
/** Agendas que atiende la persona: la suya y las de las academias donde trabaja. */
export async function misAgendas(db: Db, uid: string): Promise<AgendaPropia[]> {
  const { data: equipos } = await db.from("academia_miembros").select("academia_id").eq("perfil_id", uid);
  const filtro = [`perfil_id.eq.${uid}`, ...(equipos?.length ? [`academia_id.in.(${equipos.map((e) => e.academia_id).join()})`] : [])].join();
  const { data } = await db.from("turnos_agendas").select(`id,zona,activa,academia_id,${SELECT_DUENIO}`).or(filtro).order("creado").returns<AgendaPropia[]>();
  return data ?? [];
}

/** Enlace para reservar en un perfil o academia. null si no recibe turnos. */
export async function enlaceReserva(db: Db, de: { perfil_id: string } | { academia_id: string }): Promise<string | null> {
  const { data } = await db.from("turnos_agendas").select("id,turnos_servicios!inner(id)").match({ ...de, activa: true }).eq("turnos_servicios.activo", true).maybeSingle();
  return data ? "/reservar/" + data.id : null;
}

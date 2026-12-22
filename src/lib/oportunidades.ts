import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Usuario } from "@/lib/supabase/servidor";
import { paisValido, sinTildes, type Oportunidad, type TipoOportunidad } from "@/dominio/oportunidades";

/** Sin cuenta la base no entrega quién publicó: autor_id se pide aparte. */
const COLUMNAS = "id,tipo,titulo,detalle,requisitos,negocio,pais,ciudad,zona,fecha,horario,cupos,lugar,con_docente,monto_centavos,moneda,periodo,jornada,sin_experiencia,estado,creado_en,vence_en,rubro_id,academia_id,rubros(slug,nombre,nombre_corto,imagen_url),academias(slug,nombre,logo_url)";
export interface OportunidadPublicada extends Oportunidad {
  rubro_id: string; academia_id: string | null;
  rubros: { slug: string; nombre: string; nombre_corto: string | null; imagen_url: string | null } | null;
  academias: { slug: string; nombre: string; logo_url: string | null } | null;
}
export interface OportunidadConAutor extends OportunidadPublicada { autor_id: string; oculta: boolean }

/** Las más nuevas que siguen abiertas. La base ya saca las ocultas y las de personas bloqueadas. */
export async function buscarOportunidades(db: SupabaseClient, f: { tipo?: TipoOportunidad; rubro?: string; donde?: string }): Promise<OportunidadPublicada[] | null> {
  let q = db.from("oportunidades").select(COLUMNAS.replace("rubros(", "rubros!inner(")).eq("estado", "abierta").gt("vence_en", new Date().toISOString());
  if (f.tipo) q = q.eq("tipo", f.tipo);
  if (f.rubro) q = q.eq("rubros.slug", f.rubro);
  const donde = f.donde && sinTildes(f.donde).replace(/[%_\\,()]/g, " ").trim();
  if (donde) q = q.ilike("busca", `%${donde}%`);
  const { data, error } = await q.order("creado_en", { ascending: false }).limit(200).returns<OportunidadPublicada[]>();
  return error ? null : data;
}

export async function leerOportunidad(db: SupabaseClient, id: string, conAutor: boolean): Promise<OportunidadConAutor | null> {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null;
  const { data } = await db.from("oportunidades").select(COLUMNAS + (conAutor ? ",autor_id,oculta" : "")).eq("id", id).maybeSingle<OportunidadConAutor>();
  return data;
}

export async function misPublicadas(db: SupabaseClient, uid: string) {
  const { data } = await db.from("oportunidades").select(COLUMNAS + ",autor_id,oculta,postulaciones(estado)").eq("autor_id", uid)
    .order("creado_en", { ascending: false }).limit(60).returns<(OportunidadConAutor & { postulaciones: { estado: string }[] })[]>();
  return data ?? [];
}

/** De dónde es quien mira: su perfil o, sin cuenta, el país que dedujo el navegador. */
export async function miZona(db: SupabaseClient, user: Usuario | null): Promise<{ ciudad: string | null; pais: string | null }> {
  const { data } = user ? await db.from("perfiles").select("ciudad,pais").eq("id", user.id).maybeSingle() : { data: null };
  return { ciudad: data?.ciudad?.trim() || null, pais: paisValido(data?.pais) ?? paisValido((await cookies()).get("academia_region")?.value) };
}

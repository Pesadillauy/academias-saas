import "server-only";
import { ANUNCIOS_POR_VISITA, type ReglasPublicidad } from "@/dominio/publicidad";
import { misGustos } from "@/lib/gustos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { SELECT_TARJETA, type AcademiaResumen, type CursoTarjeta } from "@/lib/tipos";

export type AcademiaPromocionada = Pick<AcademiaResumen, "id" | "slug" | "nombre" | "logo_url" | "portada_url" | "verificada"> & { descripcion: string | null };
export type Promocionado = { tipo: "curso"; curso: CursoTarjeta; academiaId: string } | { tipo: "academia"; academia: AcademiaPromocionada };

/** null si todavía no se aplicó la migración 0015. */
export async function reglasPublicidad(): Promise<ReglasPublicidad | null> {
  const { data } = await (await crearClienteServidor()).from("publicidad_config").select("*").maybeSingle();
  return data as ReglasPublicidad | null;
}

/**
 * Los anuncios de esta visita, en el orden que sortea la base: pesan la inversión, los gustos de quien mira y cómo responde la gente.
 * Vacío si no hay nada o falta la migración.
 */
export async function listarPromocionados(rubro?: string): Promise<Promocionado[]> {
  const db = await crearClienteServidor();
  const gustos = rubro ? [] : await misGustos();
  const elegidos = await db.rpc("promociones_para_mi", { p_rubro: rubro ?? null, p_gustos: gustos, p_limite: ANUNCIOS_POR_VISITA });
  // Sin la migración 0027 lo contratado se sigue mostrando.
  const { data } = elegidos.error ? await db.rpc("promociones_vigentes", { p_rubro: rubro ?? null }) : elegidos;
  const filas = (data ?? []) as { academia_id: string; curso_id: string | null }[];
  if (!filas.length) return [];
  const idsCursos = filas.flatMap((f) => (f.curso_id ? [f.curso_id] : []));
  const idsAcademias = filas.flatMap((f) => (f.curso_id ? [] : [f.academia_id]));
  const [cursos, academias] = await Promise.all([
    idsCursos.length ? db.from("cursos").select(SELECT_TARJETA).in("id", idsCursos) : { data: [] },
    idsAcademias.length ? db.from("academias").select("id, slug, nombre, logo_url, portada_url, verificada, descripcion").in("id", idsAcademias) : { data: [] },
  ]);
  const porCurso = new Map(((cursos.data ?? []) as unknown as CursoTarjeta[]).map((c) => [c.id, c]));
  const porAcademia = new Map(((academias.data ?? []) as AcademiaPromocionada[]).map((a) => [a.id, a]));
  return filas.flatMap((f): Promocionado[] => {
    const curso = f.curso_id ? porCurso.get(f.curso_id) : undefined;
    const academia = f.curso_id ? undefined : porAcademia.get(f.academia_id);
    return curso ? [{ tipo: "curso", curso, academiaId: f.academia_id }] : academia ? [{ tipo: "academia", academia }] : [];
  });
}

export interface Resultado { academia_id: string; curso_id: string | null; vistas: number; toques: number }
/** Vistas y toques de los últimos 30 días. Sin academia, todas (solo administración). */
export async function resultadosPublicidad(academiaId?: string): Promise<Resultado[]> {
  const { data } = await (await crearClienteServidor()).rpc("resultados_publicidad", { p_academia: academiaId ?? null });
  return (data ?? []) as Resultado[];
}

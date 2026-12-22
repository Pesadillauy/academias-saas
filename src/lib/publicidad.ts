import "server-only";
import type { ReglasPublicidad } from "@/dominio/publicidad";
import { primeroMios } from "@/dominio/gustos";
import { misGustos } from "@/lib/gustos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { SELECT_TARJETA, type AcademiaResumen, type CursoTarjeta } from "@/lib/tipos";

export type AcademiaPromocionada = Pick<AcademiaResumen, "id" | "slug" | "nombre" | "logo_url" | "portada_url" | "verificada"> & { descripcion: string | null };
type ConRubros = AcademiaPromocionada & { cursos: { estado: string; rubros: { slug: string } | null }[] };
export type Promocionado = { tipo: "curso"; curso: CursoTarjeta } | { tipo: "academia"; academia: AcademiaPromocionada };

/** null si todavía no se aplicó la migración 0015. */
export async function reglasPublicidad(): Promise<ReglasPublicidad | null> {
  const { data } = await (await crearClienteServidor()).from("publicidad_config").select("*").maybeSingle();
  return data as ReglasPublicidad | null;
}

/**
 * Lo promocionado hoy: quien paga más va antes, primero entre los rubros que le interesan a quien mira.
 * Vacío si no hay nada o falta la migración.
 */
export async function listarPromocionados(rubro?: string): Promise<Promocionado[]> {
  const db = await crearClienteServidor();
  const { data } = await db.rpc("promociones_vigentes", { p_rubro: rubro ?? null });
  const filas = (data ?? []) as { academia_id: string; curso_id: string | null }[];
  if (!filas.length) return [];
  const idsCursos = filas.flatMap((f) => (f.curso_id ? [f.curso_id] : []));
  const idsAcademias = filas.flatMap((f) => (f.curso_id ? [] : [f.academia_id]));
  const [gustos, cursos, academias] = await Promise.all([
    rubro ? ([] as string[]) : misGustos(),
    idsCursos.length ? db.from("cursos").select(SELECT_TARJETA).in("id", idsCursos) : { data: [] },
    idsAcademias.length ? db.from("academias").select("id, slug, nombre, logo_url, portada_url, verificada, descripcion, cursos!cursos_academia_id_fkey(estado, rubros(slug))").in("id", idsAcademias) : { data: [] },
  ]);
  const porCurso = new Map(((cursos.data ?? []) as unknown as CursoTarjeta[]).map((c) => [c.id, c]));
  const porAcademia = new Map(((academias.data ?? []) as unknown as ConRubros[]).map((a) => [a.id, a]));
  const lista = filas.flatMap((f): Promocionado[] => {
    const curso = f.curso_id ? porCurso.get(f.curso_id) : undefined;
    const academia = f.curso_id ? undefined : porAcademia.get(f.academia_id);
    return curso ? [{ tipo: "curso", curso }] : academia ? [{ tipo: "academia", academia }] : [];
  });
  const leInteresa = (slug?: string) => !!slug && gustos.includes(slug);
  return primeroMios(lista, (p) => p.tipo === "curso" ? leInteresa(p.curso.rubros?.slug)
    : !!porAcademia.get(p.academia.id)?.cursos.some((c) => c.estado === "publicado" && leInteresa(c.rubros?.slug)));
}

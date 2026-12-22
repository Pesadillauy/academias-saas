import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizarReceta, type Receta } from "@/dominio/receta";

export interface Origen { id: string; nombre: string }
export interface DatosReceta { receta: Receta | null; origen: Origen | null; /** Trabajos publicados a partir de esta receta. */ repetida: number }

/** Recetas de una página del muro. Consulta aparte: sin la migración 0036 el muro sigue andando, sin recetas. */
export async function recetasDe(db: SupabaseClient, ids: string[]): Promise<Record<string, DatosReceta>> {
  if (!ids.length) return {};
  const [{ data }, { data: repeticiones }] = await Promise.all([
    db.from("trabajos").select("id,receta,basado_en").in("id", ids),
    db.from("trabajos").select("basado_en").in("basado_en", ids),
  ]);
  const bases = (data ?? []).flatMap((t) => t.basado_en ?? []);
  const { data: origenes } = bases.length
    ? await db.from("trabajos").select("id,perfiles!trabajos_autor_fkey(nombre)").in("id", bases).returns<{ id: string; perfiles: { nombre: string } | null }[]>() : { data: [] };
  return Object.fromEntries((data ?? []).map((t) => {
    const o = origenes?.find((x) => x.id === t.basado_en);
    return [t.id, {
      receta: normalizarReceta(t.receta), origen: o ? { id: o.id, nombre: o.perfiles?.nombre || "otra persona" } : null,
      repetida: (repeticiones ?? []).filter((r) => r.basado_en === t.id).length,
    }];
  }));
}

export interface ParaRepetir { id: string; nombre: string; rubro: string; receta: Receta }
/** La receta que se quiere repetir, lista para el editor. */
export async function recetaParaRepetir(db: SupabaseClient, id: unknown): Promise<ParaRepetir | undefined> {
  if (typeof id !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return;
  const { data } = await db.from("trabajos").select("id,receta,rubros(slug),perfiles!trabajos_autor_fkey(nombre)").eq("id", id).maybeSingle()
    .returns<{ id: string; receta: unknown; rubros: { slug: string } | null; perfiles: { nombre: string } | null }>();
  const t = data as { id: string; receta: unknown; rubros: { slug: string } | null; perfiles: { nombre: string } | null } | null;
  const receta = normalizarReceta(t?.receta);
  return t && receta ? { id: t.id, nombre: t.perfiles?.nombre || "otra persona", rubro: t.rubros?.slug ?? "", receta } : undefined;
}

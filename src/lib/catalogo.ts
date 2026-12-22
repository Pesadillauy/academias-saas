import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import type { Valoracion } from "@/componentes/curso/Estrellas";
import { mezclar } from "@/dominio/gustos";
import { fetchTraducido } from "@/idiomas/datos";
import { env } from "@/lib/env";
import { misGustos } from "@/lib/gustos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { SELECT_TARJETA, type CursoTarjeta, type Rubro } from "@/lib/tipos";

/** Sin sesión y guardando la respuesta cinco minutos: son iguales para todos y casi todas las páginas los piden. */
const publico = () => createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  global: { fetch: (entrada, opciones) => fetchTraducido(entrada, { ...opciones, next: { revalidate: 300 } }) },
  auth: { persistSession: false, autoRefreshToken: false },
});

export const listarRubros = cache(async (): Promise<Rubro[]> => {
  const { data } = await publico().from("rubros").select("*").eq("activo", true).order("orden");
  return (data ?? []) as Rubro[];
});

export interface FiltrosCatalogo { rubro?: string; categoria?: string; nivel?: string; q?: string; precio?: string; modalidad?: string; orden?: string; limite?: number }

/** Sin rubro, búsqueda ni orden elegidos, van primero los rubros que le interesan a quien mira. */
export async function buscarCursos(f: FiltrosCatalogo): Promise<CursoTarjeta[]> {
  const supabase = await crearClienteServidor();
  let q = supabase.from("cursos").select(SELECT_TARJETA).eq("estado", "publicado").eq("academias.estado", "activa");
  if (f.rubro) q = q.eq("rubros.slug", f.rubro);
  if (f.categoria) q = q.eq("categoria_id", f.categoria);
  if (f.nivel && ["inicial", "intermedio", "avanzado"].includes(f.nivel)) q = q.eq("nivel", f.nivel);
  // Sin modalidad cargada, el curso es online.
  if (f.modalidad === "online") q = q.or("ficha->>modalidad.is.null,ficha->>modalidad.neq.presencial");
  if (f.modalidad === "presencial") q = q.in("ficha->>modalidad", ["presencial", "mixta"]);
  if (f.precio === "gratis") q = q.eq("modelo_acceso", "gratis");
  if (f.precio === "suscripcion") q = q.in("modelo_acceso", ["suscripcion", "pago_unico_o_suscripcion"]);
  if (f.q?.trim()) q = q.textSearch("busqueda", f.q.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), { type: "websearch", config: "spanish" });
  q = f.orden === "precio" ? q.order("precio_centavos") : q.order("destacado", { ascending: false }).order("publicado_en", { ascending: false });
  const limite = f.limite ?? 48;
  const gustos = f.rubro || f.q?.trim() || f.orden === "precio" ? [] : await misGustos();
  const { data } = await q.limit(gustos.length ? Math.max(limite, 200) : limite);
  const cursos = (data ?? []) as unknown as CursoTarjeta[];
  return gustos.length ? mezclar(cursos, (c) => gustos.includes(c.rubros?.slug ?? "")).slice(0, limite) : cursos;
}

/** Promedio de opiniones por curso. Los cursos sin opiniones no aparecen. */
export async function valoraciones(ids: string[]): Promise<Map<string, Valoracion>> {
  if (!ids.length) return new Map();
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("cursos_valoracion").select("curso_id, promedio, cantidad").in("curso_id", ids).returns<(Valoracion & { curso_id: string })[]>();
  return new Map((data ?? []).map((v) => [v.curso_id, v]));
}

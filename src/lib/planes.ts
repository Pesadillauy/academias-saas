import "server-only";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export interface PlanPublico { slug: string; nombre: string; comision_bps: number; beneficios: string[]; dias_retencion?: number; dias_entre_retiros?: number }

/** Planes de creador tal como están en la base: los textos públicos no repiten cifras a mano. */
export async function planesCreador(): Promise<PlanPublico[]> {
  const { data } = await (await crearClienteServidor()).from("planes").select("*").eq("activo", true).eq("audiencia", "creador").order("orden");
  return (data ?? []) as PlanPublico[];
}
export const diasRetencion = (planes: PlanPublico[]) => Math.max(14, ...planes.map((p) => p.dias_retencion ?? 0));

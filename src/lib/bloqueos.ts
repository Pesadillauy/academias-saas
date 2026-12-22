import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Saca de una lista a quienes bloquearon o fueron bloqueados. Los perfiles son públicos y la base no los filtra. */
export async function sinBloqueados<T extends { id: string }>(db: SupabaseClient, personas: T[]): Promise<T[]> {
  const ven = await Promise.all(personas.map((p) => db.rpc("red_visible", { otro: p.id })));
  return personas.filter((_, i) => ven[i].data !== false);
}

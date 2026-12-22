import "server-only";
import type { crearClienteServidor } from "@/lib/supabase/servidor";

/** Cambiala solo cuando un cambio importante de los textos legales pida que todos vuelvan a aceptar. */
export const VERSION_ACEPTACION = "2026-12-22.2";

/** true si a esta persona le falta aceptar los textos. Sin la migración 0070 no pregunta. */
export async function faltaAceptar(db: Awaited<ReturnType<typeof crearClienteServidor>>, uid: string): Promise<boolean> {
  const { data, error } = await db.from("aceptaciones_legales").select("version").eq("perfil_id", uid).eq("version", VERSION_ACEPTACION).maybeSingle();
  return !error && !data;
}

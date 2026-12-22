import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const SUSPENDIDA = () => "Tu cuenta no puede publicar, comentar ni escribir por ahora. El motivo está en Ayuda, Mis pedidos.";
/** La base rechaza igual lo que haga una cuenta suspendida: esto es para explicar por qué. */
export async function estaSuspendida(db: SupabaseClient): Promise<boolean> {
  return (await db.rpc("puede_participar")).data === false;
}

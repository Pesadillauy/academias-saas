import "server-only";
import { createClient } from "@supabase/supabase-js";
import { fetchTraducido } from "@/idiomas/datos";
import { env } from "@/lib/env";

/** Cliente con service role: SOLO para webhooks y tareas de sistema. Saltea RLS. */
export function crearClienteAdmin() {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY");
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY, {
    global: { fetch: fetchTraducido },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

import { servidoresConexion } from "@/adaptadores/reparto";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Servidores para conectar vivos y mentorías. Sin ellos se intenta la conexión directa. */
export async function GET() {
  const { data } = await (await crearClienteServidor()).auth.getUser();
  if (!data.user) return Response.json({ error: "Volvé a iniciar sesión" }, { status: 401 });
  const servidores = await servidoresConexion().catch((e) => { console.error("[vivo] servidores de conexión", e instanceof Error ? e.message : e); return []; });
  return Response.json({ servidores }, { headers: { "Cache-Control": "private, no-store" } });
}

import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Cantidades sin ver para la barra superior. La base solo cuenta lo de quien consulta. */
export async function GET() {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ actividad: 0 });
  const { count } = await db.from("red_actividad").select("id", { count: "exact", head: true }).eq("destino", user.id).eq("leido", false);
  return Response.json({ actividad: count ?? 0 }, { headers: { "Cache-Control": "no-store" } });
}

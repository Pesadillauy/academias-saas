import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Cantidades sin ver para la barra superior. La base solo cuenta lo de quien consulta. */
export async function GET() {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json({ actividad: 0, mensajes: 0 });
  const [{ count }, { data }, ayuda] = await Promise.all([
    db.from("red_actividad").select("id", { count: "exact", head: true }).eq("destino", user.id).eq("leido", false),
    db.rpc("red_bandeja"),
    db.from("ayuda_pedidos").select("id", { count: "exact", head: true }).eq("perfil", user.id).eq("leido", false),
  ]);
  // Conversaciones con algo nuevo, no mensajes sueltos.
  const mensajes = ((data ?? []) as { sin_leer: number; solicitud: boolean }[]).filter((f) => f.sin_leer > 0 || f.solicitud).length;
  return Response.json({ actividad: (count ?? 0) + (ayuda.count ?? 0), mensajes }, { headers: { "Cache-Control": "no-store" } });
}

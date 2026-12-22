import { crearClienteServidor } from "@/lib/supabase/servidor";
import { estadoSesion } from "@/servicios/vivo";

/** Fase de una clase, para que la pantalla de cierre avise cuando el replay está listo. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("sesion") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Clase inválida" }, { status: 400 });
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return Response.json({ error: "Volvé a iniciar sesión" }, { status: 401 });
  const r = await estadoSesion(supabase, id);
  if (!r) return Response.json({ error: "Clase inexistente" }, { status: 404 });
  const { data: acceso } = await supabase.rpc("tiene_acceso_curso", { p_curso: r.sesion.curso_id });
  if (!acceso) return Response.json({ error: "Sin acceso" }, { status: 403 });
  return Response.json({ fase: r.fase }, { headers: { "Cache-Control": "no-store" } });
}

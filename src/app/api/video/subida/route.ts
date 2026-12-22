import { z } from "zod";
import { contextoConAcademia } from "@/componentes/creador/contexto";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { abrirSubida, cerrarSubida } from "@/servicios/video";

const id = z.string().uuid();
const esquema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("vivo"), sesion: id }),
  z.object({ op: z.literal("modulo"), modulo: id }),
  z.object({ op: z.literal("listo"), video: id, modulo: id.optional() }),
  z.object({ op: z.literal("fallo"), video: id }),
]);
const error = (mensaje: string, status = 400) => Response.json({ mensaje }, { status });

/** Subidas de video del docente: grabación de un vivo directo o archivo de un módulo. */
export async function POST(req: Request) {
  if (req.headers.get("x-academias") !== "video") return error("Solicitud inválida.");
  const parsed = esquema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return error("Solicitud inválida.");
  const d = parsed.data;
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return error("Volvé a iniciar sesión.", 401);

  try {
    if (d.op === "vivo") {
      const { data: s } = await supabase.from("sesiones_vivo").select("id, academia_id, grabacion_asset_id").eq("id", d.sesion).eq("anfitrion_id", auth.user.id).eq("proveedor", "directo").eq("estado", "en_curso").maybeSingle();
      if (!s || s.grabacion_asset_id) return error("Esta clase no se puede grabar.", 403);
      const { academia } = await contextoConAcademia(s.academia_id);
      if (academia.id !== s.academia_id || !academia.plan.grabacion_vivos) return error("Tu plan no incluye grabación.", 403);
      const subida = await abrirSubida(s.academia_id, "grabacion_vivo");
      const { error: e } = await supabase.from("sesiones_vivo").update({ grabar: true, grabacion_asset_id: subida.video }).eq("id", s.id);
      if (e) throw new Error(e.message);
      return Response.json(subida);
    }
    if (d.op === "modulo") {
      const academia = await academiaDeModulo(supabase, d.modulo);
      return academia ? Response.json(await abrirSubida(academia, "subida")) : error("No tenés permiso sobre este módulo.", 403);
    }
    // RLS: solo el equipo de la academia ve sus videos.
    const { data: v } = await supabase.from("video_assets").select("id, academia_id").eq("id", d.video).maybeSingle();
    if (!v) return error("Video inexistente.", 404);
    if (d.op === "listo" && d.modulo) {
      if ((await academiaDeModulo(supabase, d.modulo)) !== v.academia_id) return error("No tenés permiso sobre este módulo.", 403);
      const { error: e } = await supabase.from("modulos").update({ video_asset_id: v.id }).eq("id", d.modulo);
      if (e) throw new Error(e.message);
    }
    await cerrarSubida(v.id, d.op === "listo");
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[subida de video]", e instanceof Error ? e.message : e);
    return error("No pudimos preparar la subida del video. Probá de nuevo.", 502);
  }
}

async function academiaDeModulo(supabase: Awaited<ReturnType<typeof crearClienteServidor>>, modulo: string) {
  const { data } = await supabase.from("modulos").select("curso_id, cursos(academia_id)").eq("id", modulo).maybeSingle();
  if (!data) return null;
  const { data: staff } = await supabase.rpc("es_staff_curso", { p_curso: data.curso_id });
  return staff ? (data.cursos as unknown as { academia_id: string }).academia_id : null;
}

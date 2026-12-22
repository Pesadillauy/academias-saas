"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

function volver(fd: FormData, clave: "error_opinion" | "ok_opinion", mensaje: string): never {
  const pedida = String(fd.get("ruta") ?? "");
  const ruta = /^\/a\/[a-z0-9-]+\/[a-z0-9-]+$/.test(pedida) ? pedida : "/explorar";
  revalidatePath(ruta);
  redirect(`${ruta}?${clave}=${encodeURIComponent(mensaje)}#opiniones`);
}

/** Quién puede opinar lo decide la base (resenar_curso). */
export async function opinar(fd: FormData) {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("resenar_curso", {
    p_curso: String(fd.get("curso_id")), p_puntaje: Number(fd.get("puntaje")) || 0, p_texto: String(fd.get("texto") ?? ""),
  });
  if (error) volver(fd, "error_opinion", error.message);
  volver(fd, "ok_opinion", "Gracias. Tu opinión ya se ve en el curso.");
}

export async function borrarOpinion(fd: FormData) {
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("resenas").delete().eq("id", String(fd.get("resena_id")));
  if (error) volver(fd, "error_opinion", "No pudimos borrar tu opinión. Volvé a intentarlo.");
  volver(fd, "ok_opinion", "Borramos tu opinión.");
}

export async function ocultarOpinion(fd: FormData) {
  const supabase = await crearClienteServidor();
  const oculta = fd.get("oculta") === "1";
  const { error } = await supabase.rpc("ocultar_resena", { p_resena: String(fd.get("resena_id")), p_oculta: oculta });
  if (error) volver(fd, "error_opinion", error.message);
  volver(fd, "ok_opinion", oculta ? "La opinión quedó oculta." : "La opinión se ve de nuevo.");
}

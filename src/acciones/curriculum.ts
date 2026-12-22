"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { esCodigoCurriculum, leerCurriculum } from "@/dominio/curriculum";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const EDITOR = "/perfil/editar/curriculum";
const volver = (clave: "error" | "ok", mensaje: string): never => redirect(`${EDITOR}?${clave}=${encodeURIComponent(mensaje)}`);
const FALLO = () => "No pudimos guardar los cambios. Volvé a intentarlo.";

async function cuenta() {
  const db = await crearClienteServidor(), { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=" + EDITOR);
  return { db, yo: user.id };
}

/** Se llama desde el navegador: si algo falta corregir, lo escrito queda en pantalla. */
export async function guardarCurriculum(_: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  const { db, yo } = await cuenta(), r = leerCurriculum(fd);
  if ("error" in r) return r;
  const compartir = fd.get("op") === "compartir";
  const cambios = { datos: r.datos, ...(compartir && { compartido: true }) };
  const { data, error } = await db.from("curriculos").update(cambios).eq("perfil_id", yo).select("codigo");
  if (error || (!data.length && (await db.from("curriculos").insert(cambios)).error)) return { error: FALLO() };
  revalidatePath("/cv/[codigo]", "page");
  return volver("ok", compartir ? "Listo. Tu currículum ya se puede compartir." : "Guardamos tu currículum.");
}

export async function cambiarCompartir(fd: FormData) {
  const { db, yo } = await cuenta(), op = fd.get("op");
  const { error } = op === "enlace" ? await db.rpc("cambiar_enlace_curriculum") : await db.from("curriculos").update({ compartido: op === "compartir" }).eq("perfil_id", yo);
  if (error) volver("error", FALLO());
  revalidatePath("/cv/[codigo]", "page");
  volver("ok", op === "enlace" ? "Tu currículum tiene un enlace nuevo. El anterior ya no abre." : op === "compartir" ? "Listo. Tu currículum ya se puede compartir." : "Dejaste de compartir tu currículum. El enlace ya no abre.");
}

export async function decidirRecomendacion(fd: FormData) {
  const { db, yo } = await cuenta(), id = String(fd.get("id")), op = fd.get("op");
  const tabla = db.from("recomendaciones");
  const { error } = op === "borrar" ? await tabla.delete().match({ id, para: yo }) : await tabla.update({ visible: op === "mostrar" }).match({ id, para: yo });
  if (error) volver("error", FALLO());
  volver("ok", op === "borrar" ? "Borramos la recomendación." : op === "mostrar" ? "La recomendación ya se ve en tu currículum." : "La recomendación quedó oculta.");
}

/** Quién puede recomendar lo decide la base (recomendar). */
export async function recomendar(fd: FormData) {
  const codigo = String(fd.get("codigo"));
  if (!esCodigoCurriculum(codigo)) redirect("/");
  const db = await crearClienteServidor(), { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=/cv/" + codigo);
  const { error } = await db.rpc("recomendar", { p_codigo: codigo, p_texto: String(fd.get("texto") ?? "") });
  redirect(`/cv/${codigo}?recomendacion=${error ? encodeURIComponent(error.code === "P0001" ? error.message : FALLO()) : "enviada"}#recomendar`);
}

"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { esTipo, leerFormulario, tieneContacto } from "@/dominio/oportunidades";
import { miCodigoCurriculum } from "@/lib/curriculum";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { despacharAvisos } from "@/servicios/avisos";

export interface Estado { error?: string }
const REINTENTAR = () => "No pudimos guardarlo. Volvé a intentarlo.";
/** Los avisos que escribe la base (P0001) ya están pensados para leerse. */
const explicar = (e: { code?: string; message: string }) => (e.code === "P0001" ? e.message : REINTENTAR());

async function sesion() {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=/oportunidades");
  return { db, user };
}

/** Crea o, si llega `id`, cambia una publicación. Qué puede guardar cada quien lo decide la base. */
export async function guardarOportunidad(_: Estado, f: FormData): Promise<Estado> {
  const { db } = await sesion();
  const tipo = f.get("tipo"), id = String(f.get("id") ?? "");
  if (!esTipo(tipo)) return { error: REINTENTAR() };
  const leida = leerFormulario(tipo, Object.fromEntries(f));
  if ("error" in leida) return leida;
  const consulta = id ? db.from("oportunidades").update(leida.fila).eq("id", id).eq("tipo", tipo) : db.from("oportunidades").insert({ ...leida.fila, tipo });
  const { data, error } = await consulta.select("id").maybeSingle();
  if (error || !data) return { error: error ? explicar(error) : REINTENTAR() };
  revalidatePath("/oportunidades", "layout");
  redirect("/oportunidades/" + data.id);
}

export async function cambiarOportunidad(f: FormData) {
  const { db } = await sesion();
  const id = String(f.get("id")), op = f.get("op");
  const { error } = op === "borrar" ? await db.from("oportunidades").delete().eq("id", id)
    : await db.from("oportunidades").update({ estado: op === "abrir" ? "abierta" : "cerrada" }).eq("id", id);
  if (error) redirect(`/oportunidades/${encodeURIComponent(id)}?error=${encodeURIComponent(explicar(error))}`);
  revalidatePath("/oportunidades", "layout");
  if (op === "borrar") redirect("/oportunidades/mias");
}

export async function declararNacimiento(_: Estado, f: FormData): Promise<Estado> {
  const { db } = await sesion();
  const { error } = await db.rpc("declarar_nacimiento", { p_fecha: String(f.get("nacimiento")) });
  if (error) return { error: error.code === "P0001" ? error.message : "Revisá la fecha de nacimiento." };
  revalidatePath("/oportunidades", "layout");
  return {};
}

export async function anotarse(_: Estado, f: FormData): Promise<Estado> {
  const { db } = await sesion();
  const mensaje = String(f.get("mensaje") ?? "").trim();
  if (mensaje.length > 400) return { error: "Usá hasta 400 letras." };
  if (tieneContacto(mensaje)) return { error: "Sacá teléfonos, correos y enlaces. Si te aceptan, van a poder escribirse por mensaje." };
  const { error } = await db.rpc("postularme", { p_oportunidad: String(f.get("id")), p_mensaje: mensaje, p_curriculum: f.get("curriculum") === "on" ? await miCodigoCurriculum() : null });
  if (error) return { error: explicar(error) };
  despacharAvisos();
  revalidatePath("/oportunidades", "layout");
  return {};
}

export async function retirarme(f: FormData) {
  const { db } = await sesion();
  const id = String(f.get("id"));
  const { error } = await db.rpc("retirar_postulacion", { p_oportunidad: id });
  if (error) redirect(`/oportunidades/${encodeURIComponent(id)}?error=${encodeURIComponent(REINTENTAR())}`);
  revalidatePath("/oportunidades", "layout");
}

export async function responder(f: FormData) {
  const { db } = await sesion();
  const id = String(f.get("oportunidad"));
  const { error } = await db.rpc("responder_postulacion", { p_postulacion: String(f.get("id")), p_aceptar: f.get("op") === "aceptar" });
  if (error) redirect(`/oportunidades/${encodeURIComponent(id)}?error=${encodeURIComponent(explicar(error))}`);
  despacharAvisos();
  revalidatePath("/oportunidades", "layout");
}

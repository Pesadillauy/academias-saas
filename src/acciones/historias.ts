"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { enviarMensaje } from "./mensajes";
import { despacharAvisos } from "@/servicios/avisos";
import type { Respuesta } from "./interactuar";
import { REACCIONES } from "@/dominio/historias";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const REINTENTAR = () => "No pudimos guardarlo. Probá de nuevo.";

async function sesion(id?: string) {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  return user && (id === undefined || UUID.test(id)) ? { db, yo: user.id } : null;
}

export async function verHistoria(medio: string): Promise<void> {
  const s = await sesion(medio);
  // Si ya la había visto, la base rechaza la segunda vista y no pasa nada.
  if (s) await s.db.from("red_vistas").insert({ medio });
}

export async function reaccionar(medio: string, reaccion: string | null): Promise<Respuesta> {
  const s = await sesion(medio);
  if (!s || (reaccion !== null && !REACCIONES.includes(reaccion))) return { error: REINTENTAR() };
  const { data, error } = await s.db.from("red_vistas").update({ reaccion }).match({ medio, actor: s.yo }).select("medio");
  if (error) return { error: REINTENTAR() };
  if (!data.length && (await s.db.from("red_vistas").insert({ medio, reaccion })).error) return { error: REINTENTAR() };
  if (reaccion) despacharAvisos();
  return {};
}

/** Responder llega como mensaje. Sin permiso previo, se envía la solicitud. */
export async function responderHistoria(medio: string, autor: string, texto: string): Promise<{ ok?: string; error?: string }> {
  const s = await sesion(medio);
  if (!s || !UUID.test(autor)) return { error: REINTENTAR() };
  const { data: p } = await s.db.from("red_permisos").select("estado").match({ emisor: s.yo, receptor: autor }).maybeSingle();
  if (p?.estado === "aceptado") {
    const r = await enviarMensaje(autor, texto, { medio });
    return r.error ? r : { ok: "Respuesta enviada." };
  }
  if (p?.estado === "rechazado") return { error: "Esta persona no recibe mensajes tuyos." };
  if (!p && (await s.db.from("red_permisos").insert({ receptor: autor })).error) return { error: REINTENTAR() };
  despacharAvisos();
  return { error: p ? "Todavía no aceptó tu solicitud. Mientras tanto podés reaccionar." : "Le pedimos permiso para escribirle. Cuando acepte vas a poder responder; mientras tanto podés reaccionar." };
}

export interface Espectador { id: string; nombre: string; foto: string | null; reaccion: string | null }
export async function quienesVieron(medio: string): Promise<Espectador[]> {
  const s = await sesion(medio);
  if (!s) return [];
  const { data } = await s.db.from("red_vistas").select("actor,reaccion,perfiles!red_vistas_actor_fkey(nombre,avatar_url)").eq("medio", medio).order("creado", { ascending: false }).limit(300);
  return ((data ?? []) as unknown as { actor: string; reaccion: string | null; perfiles: { nombre: string; avatar_url: string | null } | null }[])
    .map((v) => ({ id: v.actor, nombre: v.perfiles?.nombre || "Miembro", foto: v.perfiles?.avatar_url ?? null, reaccion: v.reaccion }));
}

/** Arma o cambia un grupo de destacadas con las historias elegidas. */
export async function guardarDestacada(f: FormData): Promise<void> {
  const s = await sesion();
  if (!s) redirect("/ingresar?siguiente=/perfil/editar/destacadas");
  const antes = String(f.get("antes") ?? "").slice(0, 20), nombre = String(f.get("nombre") ?? "").trim().slice(0, 20);
  const ids = f.get("op") === "quitar" ? [] : f.getAll("medio").map(String).filter((id) => UUID.test(id)).slice(0, 100);
  const volver = (error: string) => redirect("/perfil/editar/destacadas?error=" + error + (antes ? "&grupo=" + encodeURIComponent(antes) : ""));
  if (f.get("op") !== "quitar" && (!nombre || !ids.length)) volver(nombre ? "elegir" : "nombre");
  const mias = () => s.db.from("red_medios").update({ destacada: null }).eq("autor", s.yo);
  if (ids.length && (await s.db.from("red_medios").update({ destacada: nombre }).eq("autor", s.yo).in("id", ids)).error) volver("guardar");
  if (antes) {
    const sueltas = mias().eq("destacada", antes);
    if ((await (ids.length ? sueltas.not("id", "in", `(${ids.join(",")})`) : sueltas)).error) volver("guardar");
  }
  revalidatePath("/", "layout");
  redirect("/perfil/" + s.yo);
}

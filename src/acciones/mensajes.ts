"use server";
import { leerMensajes, type Mensaje } from "@/lib/mensajes";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { despacharAvisos } from "@/servicios/avisos";
import type { Respuesta } from "./interactuar";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const REINTENTAR = () => "No pudimos enviarlo. Probá de nuevo.";

async function sesion(...ids: string[]) {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  return user && ids.every((id) => UUID.test(id)) ? { db, yo: user.id } : null;
}

export async function enviarMensaje(con: string, texto: string, extra: { trabajo?: string; medio?: string } = {}): Promise<Respuesta> {
  const ids = Object.values(extra).filter((x) => x !== undefined);
  const s = await sesion(con, ...ids);
  if (!s) return { error: "Tu sesión venció. Ingresá de nuevo." };
  const limpio = String(texto).trim();
  if ((!limpio && !extra.trabajo) || limpio.length > 500) return { error: "Escribí hasta 500 letras." };
  const { error } = await s.db.from("red_mensajes").insert({ receptor: con, texto: limpio, ...(extra.trabajo && { trabajo: extra.trabajo }), ...(extra.medio && { medio: extra.medio }) });
  if (!error) {
    despacharAvisos();
    return {};
  }
  return { error: error.code === "42501" ? "Todavía no te dio permiso para escribirle." : error.code === "PL001" ? "Esperá un momento antes de enviar otro." : REINTENTAR() };
}

/** Mensajes al día con una persona; lo recibido queda como leído. */
export async function abrirConversacion(con: string): Promise<Mensaje[] | null> {
  const s = await sesion(con);
  if (!s) return null;
  await s.db.from("red_mensajes").update({ leido: new Date().toISOString() }).match({ emisor: con, receptor: s.yo }).is("leido", null);
  return leerMensajes(s.db, s.yo, con);
}

export interface Contacto { id: string; nombre: string; foto: string | null }
/** Personas que aceptaron recibir mensajes de quien consulta. */
export async function misContactos(): Promise<Contacto[]> {
  const s = await sesion();
  if (!s) return [];
  const { data } = await s.db.from("red_permisos").select("receptor,perfiles!red_permisos_receptor_fkey(nombre,avatar_url)").match({ emisor: s.yo, estado: "aceptado" }).limit(60);
  return ((data ?? []) as unknown as { receptor: string; perfiles: { nombre: string; avatar_url: string | null } | null }[])
    .map((p) => ({ id: p.receptor, nombre: p.perfiles?.nombre || "Miembro", foto: p.perfiles?.avatar_url ?? null }));
}

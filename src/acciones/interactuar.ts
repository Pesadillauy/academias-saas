"use server";
import { revalidatePath } from "next/cache";
import { leerReceta } from "@/dominio/receta";
import { rutasFotos, type Comentario, type Persona } from "@/lib/trabajos";
import { estaSuspendida, SUSPENDIDA } from "@/lib/cuidado";
import { despacharAvisos } from "@/servicios/avisos";
import { sinBloqueados } from "@/lib/bloqueos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/**
 * Interacciones que la pantalla ya mostró antes de guardar. Devuelven el error en lugar de redirigir,
 * y no revalidan: volver a firmar las fotos las haría parpadear en cada toque.
 */
export type Respuesta = { error?: string };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const SIN_SESION = () => "Tu sesión venció. Ingresá de nuevo.";
const REINTENTAR = () => "No pudimos guardarlo. Probá de nuevo.";

async function sesion(...ids: unknown[]) {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: SIN_SESION() } as const;
  if (!ids.every((id) => typeof id === "string" && UUID.test(id))) return { error: REINTENTAR() } as const;
  return { db, yo: user.id, error: undefined } as const;
}
/** 23505: ya estaba guardado, que es lo que se quería. */
const resultado = (error: { code?: string } | null): Respuesta => (error && error.code !== "23505" ? { error: REINTENTAR() } : {});

export async function gustar(trabajo: string, si: boolean): Promise<Respuesta> {
  const s = await sesion(trabajo);
  if (s.error !== undefined) return s;
  const par = { trabajo, autor: s.yo };
  const { error } = si ? await s.db.from("aplausos").insert(par) : await s.db.from("aplausos").delete().match(par);
  if (si) despacharAvisos();
  return resultado(error);
}

export async function guardar(trabajo: string, si: boolean): Promise<Respuesta> {
  const s = await sesion(trabajo);
  if (s.error !== undefined) return s;
  const par = { trabajo, actor: s.yo };
  return resultado((si ? await s.db.from("red_guardados").insert(par) : await s.db.from("red_guardados").delete().match(par)).error);
}

export async function seguir(destino: string, si: boolean): Promise<Respuesta> {
  const s = await sesion(destino);
  if (s.error !== undefined) return s;
  const par = { destino, actor: s.yo };
  const { error } = si ? await s.db.from("red_seguidores").insert(par) : await s.db.from("red_seguidores").delete().match(par);
  if (si) despacharAvisos();
  return resultado(error);
}

export async function comentar(trabajo: string, texto: string, padre: string | null): Promise<Respuesta & { comentario?: Comentario }> {
  const s = await sesion(trabajo, ...(padre ? [padre] : []));
  if (s.error !== undefined) return s;
  const limpio = String(texto).trim();
  if (!limpio || limpio.length > 400) return { error: "Escribí hasta 400 letras." };
  const { data, error } = await s.db.from("respuestas").insert({ trabajo, autor: s.yo, texto: limpio, padre })
    .select("id,autor,texto,creado,padre,perfiles!respuestas_autor_fkey(nombre,avatar_url,usuario)").single().returns<Comentario>();
  if (!error) despacharAvisos();
  if (error?.code === "42501" && await estaSuspendida(s.db)) return { error: SUSPENDIDA() };
  return error ? { error: REINTENTAR() } : { comentario: data as Comentario };
}

export async function borrarComentario(id: string): Promise<Respuesta> {
  const s = await sesion(id);
  if (s.error !== undefined) return s;
  const { data, error } = await s.db.from("respuestas").delete().eq("id", id).select("id");
  return error || !data.length ? { error: REINTENTAR() } : {};
}

export async function editarTrabajo(id: string, texto: string): Promise<Respuesta> {
  const s = await sesion(id);
  if (s.error !== undefined) return s;
  const limpio = String(texto).trim();
  if (!limpio || limpio.length > 800) return { error: "Escribí hasta 800 letras." };
  const { data, error } = await s.db.from("trabajos").update({ texto: limpio }).match({ id, autor: s.yo }).select("id");
  return error || !data.length ? { error: REINTENTAR() } : {};
}

/** `receta` es el JSON del editor; vacía, se quita. */
export async function guardarReceta(id: string, receta: string): Promise<Respuesta> {
  const s = await sesion(id);
  if (s.error !== undefined) return s;
  const { data, error } = await s.db.from("trabajos").update({ receta: leerReceta(receta) }).match({ id, autor: s.yo }).select("id");
  return error || !data.length ? { error: REINTENTAR() } : {};
}

export async function fijarTrabajo(id: string, si: boolean): Promise<Respuesta> {
  const s = await sesion(id);
  if (s.error !== undefined) return s;
  const { data, error } = await s.db.from("trabajos").update({ fijado: si ? new Date().toISOString() : null }).match({ id, autor: s.yo }).select("id");
  if (error?.code === "P0003") return { error: "Ya fijaste 3 trabajos. Quitá uno para sumar este." };
  return error || !data.length ? { error: REINTENTAR() } : {};
}

export async function borrarTrabajo(id: string): Promise<Respuesta> {
  const s = await sesion(id);
  if (s.error !== undefined) return s;
  const { data, error } = await s.db.from("trabajos").delete().match({ id, autor: s.yo }).select("fotos").maybeSingle();
  if (error || !data) return { error: REINTENTAR() };
  await s.db.storage.from("trabajos").remove(rutasFotos(s.yo, id, data.fotos));
  revalidatePath("/", "layout");
  return {};
}

export async function marcarActividadLeida(): Promise<void> {
  const s = await sesion();
  if (s.error !== undefined) return;
  await s.db.from("red_actividad").update({ leido: true }).match({ destino: s.yo, leido: false });
}

export type PersonaHallada = Persona & { id: string; oficio: string | null };
/** Personas por nombre o por usuario, para mencionar y compartir. */
export async function buscarPersonas(q: string): Promise<PersonaHallada[]> {
  const s = await sesion();
  const limpio = String(q).replace(/[^\p{L}\d_. ]/gu, "").trim().slice(0, 30);
  if (s.error !== undefined || !limpio) return [];
  const patron = `"%${limpio.replace(/_/g, "\\\\_")}%"`;
  const { data } = await s.db.from("perfiles").select("id,nombre,usuario,avatar_url,oficio").neq("id", s.yo).not("usuario", "is", null).or(`nombre.ilike.${patron},usuario.ilike.${patron}`).limit(6);
  return sinBloqueados(s.db, (data ?? []) as PersonaHallada[]);
}

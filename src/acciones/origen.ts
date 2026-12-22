"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DESCUENTOS, slugCampana } from "@/dominio/origen";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const uuid = z.string().uuid();

function volver(ruta: string, clave: "ok" | "error", mensaje: string): never {
  redirect(`${ruta}${ruta.includes("?") ? "&" : "?"}${clave}=${encodeURIComponent(mensaje)}`);
}

/** Lo que se descuenta a quien llega con el enlace de la academia. La RLS solo deja a quien es propietario. */
export async function guardarDescuentoEnlace(fd: FormData) {
  const academia = uuid.safeParse(fd.get("academia")), descuento = Number(fd.get("descuento"));
  if (!academia.success || !DESCUENTOS.includes(descuento)) volver("/panel/enlace", "error", "Elegí un descuento de la lista");
  const ruta = `/panel/enlace?academia=${academia.data}`;
  const { data, error } = await (await crearClienteServidor()).from("academias").update({ descuento_enlace: descuento }).eq("id", academia.data).select("id").maybeSingle();
  if (error || !data) volver(ruta, "error", error?.message ?? "Solo quien es propietario puede cambiarlo");
  revalidatePath("/panel/enlace");
  volver(ruta, "ok", "Descuento guardado");
}

const CAMPANAS = "/admin/campanas";

/** Acepta una dirección completa o solo la ruta: queda guardada la ruta dentro de PulsoLook. */
function rutaDestino(v: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const ruta = v.trim().replace(/^https?:\/\/[^/]+/, "") || "/";
  const sin = base && (ruta === base || ruta.startsWith(`${base}/`)) ? ruta.slice(base.length) || "/" : ruta;
  return sin.startsWith("/") ? sin : `/${sin}`;
}

export async function crearCampana(fd: FormData) {
  const nombre = String(fd.get("nombre") ?? "").trim(), slug = slugCampana(nombre);
  const destino = rutaDestino(String(fd.get("destino") ?? ""));
  if (nombre.length < 3 || nombre.length > 80 || slug.length < 3) volver(CAMPANAS, "error", "Poné un nombre de 3 a 80 letras");
  if (!/^\/([^/\\]|$)/.test(destino) || destino.length > 200) volver(CAMPANAS, "error", "Revisá la página a la que lleva");
  const { error } = await (await crearClienteServidor()).from("campanas").insert({ nombre, slug, destino });
  if (error) volver(CAMPANAS, "error", error.code === "23505" ? "Ya hay una campaña con ese nombre" : error.message);
  revalidatePath(CAMPANAS);
  volver(CAMPANAS, "ok", "Campaña creada. Usá su enlace en el anuncio.");
}

export async function cambiarCampana(fd: FormData) {
  const { data, error } = await (await crearClienteServidor()).from("campanas").update({ activa: fd.get("activa") === "1" }).eq("id", String(fd.get("id"))).select("id").maybeSingle();
  if (error || !data) volver(CAMPANAS, "error", error?.message ?? "Solo administradores");
  revalidatePath(CAMPANAS);
  volver(CAMPANAS, "ok", "Cambios guardados");
}

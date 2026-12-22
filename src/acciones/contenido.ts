"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CANALES_AUTOMATICOS, esCanal } from "@/dominio/contenido";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { canalConectado, prepararCuentaOficial } from "@/servicios/contenido";

const RUTA = "/admin/contenido";
function volver(clave: "ok" | "error", mensaje: string): never {
  revalidatePath(RUTA);
  redirect(`${RUTA}?${clave}=${encodeURIComponent(mensaje)}`);
}

// En todas, la RLS solo deja escribir a un admin: sin permiso no vuelve ninguna fila.
export async function guardarCalendario(fd: FormData) {
  const horas = [...new Set(fd.getAll("hora").filter((h) => h !== "").map(Number))].filter((h) => Number.isInteger(h) && h >= 0 && h <= 23).sort((a, b) => a - b);
  if (!horas.length) volver("error", "Elegí al menos un horario");
  const canales = fd.getAll("canal").filter(esCanal).filter((c) => CANALES_AUTOMATICOS.includes(c) && canalConectado(c));
  const { data, error } = await (await crearClienteServidor()).from("contenido_config").update({ horas: horas.slice(0, 6), canales }).eq("id", true).select("activo").maybeSingle();
  if (error || !data) volver("error", error?.message ?? "Solo administradores");
  volver("ok", "Cambios guardados");
}

export async function prenderContenido(fd: FormData) {
  const prender = fd.get("prender") === "1";
  const db = await crearClienteServidor();
  if (prender) {
    const { data } = await db.from("contenido_config").select("canales").maybeSingle();
    if (!data?.canales?.length) volver("error", "Antes elegí dónde publicar y guardá");
    if (!(await db.rpc("es_admin")).data) volver("error", "Solo administradores");
    try {
      await prepararCuentaOficial();
    } catch (e) {
      volver("error", (e as Error).message);
    }
  }
  const { data, error } = await db.from("contenido_config").update({ activo: prender, ...(prender && { activado_en: new Date().toISOString() }) }).eq("id", true).select("activo").maybeSingle();
  if (error || !data) volver("error", error?.message ?? "Solo administradores");
  volver("ok", prender ? "Listo. Empieza en el próximo horario." : "Apagado. No sale nada más.");
}

export async function reintentarEnvio(fd: FormData) {
  const { data, error } = await (await crearClienteServidor()).from("contenido_envios").delete().eq("id", String(fd.get("id"))).eq("estado", "fallo").select("id").maybeSingle();
  if (error || !data) volver("error", error?.message ?? "Ese envío ya no se puede reintentar");
  volver("ok", "Vuelve a la cola y sale en el próximo horario libre");
}

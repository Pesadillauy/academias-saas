"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { plazos } from "@/dominio/desafios";
import { despacharAvisos } from "@/servicios/avisos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const ADMIN = "/admin/desafios";
const uuid = z.string().uuid();

function volver(ruta: string, clave: "ok" | "error", mensaje: string): never {
  redirect(`${ruta}?${clave}=${encodeURIComponent(mensaje)}`);
}
/** PL001: la base escribió el mensaje para mostrarlo. */
const mensaje = (e: { code?: string; message: string }) => (e.code === "PL001" ? e.message : "No pudimos guardarlo. Probá de nuevo.");

export async function votarDesafio(trabajo: string, si: boolean): Promise<{ quedan: number; error?: undefined } | { error: string }> {
  if (!uuid.safeParse(trabajo).success) return { error: "No pudimos guardarlo. Probá de nuevo." };
  const { data, error } = await (await crearClienteServidor()).rpc("desafio_votar", { p_trabajo: trabajo, p_si: si === true });
  if (error?.code === "42501") return { error: "Tu sesión venció. Ingresá de nuevo." };
  return error ? { error: mensaje(error) } : { quedan: data as number };
}

export async function participarDesafio(fd: FormData) {
  const desafio = String(fd.get("desafio")), trabajo = String(fd.get("trabajo") ?? "");
  if (!uuid.safeParse(desafio).success) redirect("/desafios");
  const ruta = `/desafios/${desafio}`;
  if (!uuid.safeParse(trabajo).success) volver(ruta, "error", "Elegí cuál de tus trabajos querés presentar");
  const { error } = await (await crearClienteServidor()).rpc("desafio_participar", { p_desafio: desafio, p_trabajo: trabajo });
  if (error) volver(ruta, "error", mensaje(error));
  revalidatePath("/", "layout");
  volver(ruta, "ok", "Listo, tu trabajo ya está participando");
}

export async function retirarDelDesafio(fd: FormData) {
  const desafio = String(fd.get("desafio"));
  if (!uuid.safeParse(desafio).success) redirect("/desafios");
  const { error } = await (await crearClienteServidor()).rpc("desafio_retirar", { p_desafio: desafio });
  if (error) volver(`/desafios/${desafio}`, "error", mensaje(error));
  revalidatePath("/", "layout");
  volver(`/desafios/${desafio}`, "ok", "Tu trabajo ya no participa. Sigue publicado en tu perfil.");
}

const esquema = z.object({
  titulo: z.string().trim().min(3, "El título tiene que tener al menos 3 letras").max(80, "El título es muy largo"),
  consigna: z.string().trim().min(10, "Contá un poco más qué hay que hacer").max(600, "La consigna es muy larga"),
  rubro_id: z.union([z.literal("").transform(() => null), uuid]),
  empieza: z.string(), envios: z.string(), termina: z.string(),
});

export async function guardarDesafio(fd: FormData) {
  const r = esquema.safeParse(Object.fromEntries(fd));
  if (!r.success) volver(ADMIN, "error", r.error.issues[0].message);
  const { empieza, envios, termina, ...datos } = r.data;
  const fechas = plazos({ empieza, envios, termina });
  if ("error" in fechas) volver(ADMIN, "error", fechas.error);
  const id = String(fd.get("id") ?? "");
  // La RLS solo deja escribir a un admin y mientras no haya terminado: si no, no vuelve ninguna fila.
  const tabla = (await crearClienteServidor()).from("desafios");
  const { data, error } = await (uuid.safeParse(id).success ? tabla.update({ ...datos, ...fechas }).eq("id", id) : tabla.insert({ ...datos, ...fechas })).select("id").maybeSingle();
  if (error || !data) volver(ADMIN, "error", error ? mensaje(error) : "Ese desafío ya terminó");
  revalidatePath("/", "layout");
  volver(ADMIN, "ok", id ? "Cambios guardados" : "Listo, el desafío quedó programado");
}

const HECHO = {
  cancelar: "Desafío cancelado", publicar: "Resultado publicado", descalificar: "Ese trabajo quedó fuera", readmitir: "Ese trabajo vuelve a participar",
  anular: "Votos dudosos anulados", restituir: "Los votos vuelven a contar",
};
export async function administrarDesafio(fd: FormData) {
  const r = z.object({ desafio: uuid, accion: z.enum(Object.keys(HECHO) as [keyof typeof HECHO]), trabajo: uuid.optional() }).safeParse(Object.fromEntries(fd));
  if (!r.success) volver(ADMIN, "error", "No pudimos guardarlo. Probá de nuevo.");
  const { error } = await (await crearClienteServidor()).rpc("desafio_administrar", { p_desafio: r.data.desafio, p_accion: r.data.accion, p_trabajo: r.data.trabajo ?? null });
  if (error) volver(ADMIN, "error", mensaje(error));
  if (r.data.accion === "publicar") despacharAvisos();
  revalidatePath("/", "layout");
  volver(ADMIN, "ok", HECHO[r.data.accion]);
}

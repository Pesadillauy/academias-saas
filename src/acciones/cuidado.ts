"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { esMotivo } from "@/dominio/cuidado";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { despacharAvisos } from "@/servicios/avisos";
import { avisarAyuda } from "@/servicios/ayuda";
import type { Respuesta } from "./interactuar";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function denunciar(tipo: string, id: string, motivo: string, detalle: string): Promise<Respuesta> {
  const db = await crearClienteServidor();
  if (!(await db.auth.getUser()).data.user) return { error: "Ingresá a tu cuenta para denunciar. Si no tenés, escribinos desde Ayuda." };
  if (!UUID.test(id) || !esMotivo(motivo)) return { error: "Elegí un motivo." };
  const { error } = await db.rpc("denunciar", { p_tipo: String(tipo), p_id: id, p_motivo: motivo, p_detalle: String(detalle).slice(0, 500) });
  if (error) return { error: error.code === "PL001" ? "Llegaste al límite de denuncias por hoy. Si es urgente, escribinos desde Ayuda." : "No pudimos enviarla. Puede que eso ya no esté publicado." };
  despacharAvisos();
  return {};
}

/** La pantalla se actualiza al cerrar la ventana: antes se llevaría puesta la confirmación. */
export async function bloquear(destino: string): Promise<Respuesta> {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user || !UUID.test(destino)) return { error: "No pudimos bloquear. Probá de nuevo." };
  const { error } = await db.from("red_bloqueos").insert({ actor: user.id, destino });
  if (error && error.code !== "23505") return { error: "No pudimos bloquear. Probá de nuevo." };
  return {};
}

// Administración. La base comprueba en cada función que quien llama sea admin.
async function terminar(error: { message: string } | null, ok: string): Promise<never> {
  if (!error) {
    despacharAvisos();
    revalidatePath("/", "layout");
  }
  redirect(`/admin/cuidado?${error ? "error" : "ok"}=${encodeURIComponent(error ? error.message : ok)}`);
}

export async function resolverDenuncia(f: FormData) {
  const db = await crearClienteServidor();
  const dias = Number(f.get("dias")) || 0, retirar = f.get("decision") === "retirar";
  const id = String(f.get("id"));
  const { data: d } = await db.from("red_avisos").select("destino").eq("id", id).maybeSingle();
  // "Está bien así" no suspende aunque haya quedado elegido un plazo.
  const suspender = f.get("decision") === "bien" ? 0 : dias;
  if (!retirar && f.get("decision") !== "bien" && !suspender) return terminar({ message: "Elegí por cuánto tiempo suspender la cuenta." }, "");
  const { error } = await db.rpc("resolver_denuncia", { p_id: id, p_retirar: retirar, p_dias: suspender, p_nota: String(f.get("nota") ?? "") });
  if (!error && d?.destino && (retirar || suspender)) avisarAyuda(d.destino, "aviso-" + id);
  return terminar(error, retirar ? "Lo retiramos y le avisamos a quien lo publicó." : suspender ? "Suspendimos la cuenta y le avisamos." : "Listo, queda publicado.");
}
export async function levantarSuspension(f: FormData) {
  const db = await crearClienteServidor();
  return terminar((await db.rpc("levantar_suspension", { p_perfil: String(f.get("perfil")) })).error, "La cuenta ya puede participar de nuevo.");
}
export async function revisarTrabajo(f: FormData) {
  const db = await crearClienteServidor();
  const aprobar = f.get("decision") === "aprobar";
  const { error } = await db.rpc("revisar_trabajo", { p_id: String(f.get("id")), p_aprobar: aprobar, p_nota: String(f.get("nota") ?? "") });
  return terminar(error, aprobar ? "El trabajo ya se ve en la comunidad." : "No se publicó y le avisamos por qué.");
}

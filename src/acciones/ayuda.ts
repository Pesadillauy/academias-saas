"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { esTema } from "@/dominio/cuidado";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { despacharAvisos } from "@/servicios/avisos";
import { avisarAyuda } from "@/servicios/ayuda";

/** Devuelve el error para que nadie pierda lo que escribió. */
export type EstadoAyuda = { error?: string; enviado?: boolean };
const MUCHOS = () => "Ya recibimos varios pedidos tuyos hoy. Te vamos a responder ahí mismo.";

export async function pedirAyuda(_: EstadoAyuda, f: FormData): Promise<EstadoAyuda> {
  const texto = String(f.get("texto") ?? "").trim().slice(0, 2000), tema = f.get("tema"), enlace = String(f.get("enlace") ?? "").trim().slice(0, 500);
  if (!esTema(tema)) return { error: "Elegí sobre qué es." };
  if (texto.length < 10) return { error: "Contanos un poco más, así podemos ayudarte." };
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (user) {
    const orden = z.uuid().safeParse(f.get("orden"));
    if (tema === "devolucion" && !orden.success) return { error: "Elegí la compra." };
    const { data, error } = await db.rpc("ayuda_pedir", { p_tema: tema, p_texto: texto, p_orden: tema === "devolucion" ? orden.data : null, p_enlace: enlace });
    if (error?.code === "23505") return { error: "Ya tenés un pedido abierto por esa compra. Seguilo en Mis pedidos." };
    if (error) return { error: error.code === "PL001" ? MUCHOS() : "No pudimos enviarlo. Probá de nuevo." };
    despacharAvisos();
    revalidatePath("/ayuda", "layout");
    redirect(`/ayuda/pedidos/${data}?ok=1`);
  }
  const correo = z.email().max(200).safeParse(String(f.get("correo") ?? "").trim());
  if (!correo.success) return { error: "Revisá tu correo: te respondemos ahí." };
  if (tema === "devolucion") return { error: "Ingresá a tu cuenta para pedir una devolución: así vemos tu compra." };
  // Campo escondido: una persona no lo ve, un programa que llena formularios sí.
  if (f.get("sitio")) return { enviado: true };
  const { error } = await crearClienteAdmin().rpc("ayuda_pedir_sin_cuenta", { p_correo: correo.data, p_tema: tema, p_texto: texto, p_enlace: enlace });
  if (error) return { error: error.code === "PL001" ? "Hoy recibimos muchos pedidos. Probá mañana." : "No pudimos enviarlo. Probá de nuevo." };
  despacharAvisos();
  return { enviado: true };
}

export type EstadoArrepentimiento = { error?: string; recibido?: string };
/** Botón de arrepentimiento: cancela sin pedir motivo. Con cuenta queda en Mis pedidos; sin cuenta, la constancia es la pantalla. */
export async function arrepentirse(_: EstadoArrepentimiento, f: FormData): Promise<EstadoArrepentimiento> {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (user) {
    const orden = z.uuid().safeParse(f.get("orden"));
    if (!orden.success) return { error: "Elegí la compra." };
    // Una mentoría que todavía no pasó se cancela entera: libera el horario y le avisa al docente.
    const { data: reserva } = await db.from("mentoria_reservas").select("id").eq("orden_id", orden.data).eq("alumno_id", user.id).maybeSingle();
    if (reserva) {
      const { error } = await db.rpc("mentoria_cancelar", { p_reserva: reserva.id, p_motivo: null });
      if (!error) {
        despacharAvisos();
        revalidatePath("/mentorias", "layout");
        redirect(`/mentorias/${reserva.id}?ok=${encodeURIComponent("Cancelada. Vamos a devolverte el dinero por el mismo medio de pago")}`);
      }
    }
    const { data, error } = await db.rpc("ayuda_pedir", { p_tema: "devolucion", p_texto: "Me arrepentí de esta compra y la cancelo (Botón de arrepentimiento).", p_orden: orden.data, p_enlace: null });
    if (error?.code === "23505") return { error: "Ya tenés un pedido abierto por esa compra. Seguilo en Mis pedidos." };
    if (error) return { error: error.code === "PL001" ? MUCHOS() : "No pudimos enviarlo. Probá de nuevo." };
    despacharAvisos();
    revalidatePath("/ayuda", "layout");
    redirect(`/ayuda/pedidos/${data}?ok=1`);
  }
  const correo = z.email().max(200).safeParse(String(f.get("correo") ?? "").trim()), texto = String(f.get("texto") ?? "").trim().slice(0, 1500);
  if (!correo.success) return { error: "Revisá tu correo: te respondemos ahí." };
  if (texto.length < 5) return { error: "Contanos qué compraste, así encontramos la compra." };
  const recibido = new Date().toLocaleString("es-UY", { dateStyle: "short", timeStyle: "short", timeZone: "America/Montevideo" });
  if (f.get("sitio")) return { recibido };
  const { error } = await crearClienteAdmin().rpc("ayuda_pedir_sin_cuenta", { p_correo: correo.data, p_tema: "devolucion", p_texto: "Botón de arrepentimiento. " + texto, p_enlace: "" });
  if (error) return { error: error.code === "PL001" ? "Ya recibimos varios pedidos con ese correo. Te vamos a responder ahí." : "No pudimos enviarlo. Probá de nuevo." };
  despacharAvisos();
  return { recibido };
}

export async function responderPedido(f: FormData) {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=/ayuda/pedidos");
  const id = String(f.get("id")), cerrar = f.get("cerrar") === "1";
  const { data: p } = await db.from("ayuda_pedidos").select("perfil").eq("id", id).maybeSingle();
  if (!p) redirect("/ayuda/pedidos");
  const equipo = p.perfil !== user.id;
  const ruta = equipo ? "/admin/ayuda/" + id : "/ayuda/pedidos/" + id;
  const { error } = await db.rpc("ayuda_responder", { p_pedido: id, p_texto: String(f.get("texto") ?? "").slice(0, 2000), p_cerrar: cerrar });
  if (error) redirect(`${ruta}?error=${encodeURIComponent(error.code === "PL001" ? "Ya nos escribiste varias veces hoy. Esperá nuestra respuesta." : "No pudimos enviarlo. Probá de nuevo.")}`);
  despacharAvisos();
  if (equipo && p.perfil) avisarAyuda(p.perfil, id + "-" + Date.now());
  revalidatePath("/", "layout");
  redirect(ruta);
}

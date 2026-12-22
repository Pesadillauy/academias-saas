"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { leerAgenda } from "@/dominio/turnos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { despacharAvisos } from "@/servicios/avisos";

const uuid = z.guid();
const esId = (v: FormDataEntryValue | null): v is string => uuid.safeParse(v).success;

async function sesion(siguiente: string) {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=" + encodeURIComponent(siguiente));
  return { db, yo: user.id };
}
/** La base explica en español lo que no se pudo (TU001). El resto es una falla nuestra. */
function mensaje(error: { code?: string; message: string }) {
  if (error.code === "TU001") return error.message + ".";
  console.error("[turnos]", error.message);
  return "No pudimos guardarlo. Volvé a intentarlo.";
}
const con = (ruta: string, clave: "ok" | "error", texto: string) => `${ruta}${ruta.includes("?") ? "&" : "?"}${clave}=${encodeURIComponent(texto)}`;

export async function guardarAgenda(fd: FormData): Promise<{ error: string }> {
  const academia = fd.get("academia_id");
  const { db } = await sesion("/agenda/ajustes");
  if (academia && !esId(academia)) return { error: "No encontramos esa academia." };
  const agenda = leerAgenda(fd);
  if ("error" in agenda) return { error: agenda.error + "." };
  const { error } = await db.rpc("turnos_guardar", { p_academia: academia || null, p: { ...agenda, servicios: agenda.servicios.map((s, orden) => ({ ...s, orden })) } });
  if (error) return { error: error.code === "42501" ? "Solo quien es propietario de la academia puede cambiar esto." : mensaje(error) };
  revalidatePath("/", "layout");
  redirect(con("/agenda", "ok", agenda.activa ? "Guardado. El botón Reservar turno ya se ve en tu página." : "Guardado. Por ahora no recibís turnos."));
}

export async function reservarTurno(fd: FormData) {
  const agenda = fd.get("agenda"), servicio = fd.get("servicio"), hora = String(fd.get("hora") ?? "");
  if (!esId(agenda) || !esId(servicio)) redirect("/turnos");
  const dia = String(fd.get("dia") ?? "").slice(0, 10), ruta = `/reservar/${agenda}?servicio=${servicio}&dia=${encodeURIComponent(dia)}`;
  const { db } = await sesion(ruta);
  if (Number.isNaN(Date.parse(hora))) redirect(con(ruta, "error", "Elegí una hora."));
  const { data, error } = await db.rpc("turno_reservar", { p_servicio: servicio, p_inicia: hora, p_nota: String(fd.get("nota") ?? "").slice(0, 300) });
  if (error) redirect(con(ruta, "error", mensaje(error)));
  despacharAvisos();
  revalidatePath("/", "layout");
  redirect("/turnos?nuevo=" + data);
}

export async function anotarTurno(fd: FormData) {
  const servicio = fd.get("servicio"), fecha = String(fd.get("fecha") ?? ""), hora = String(fd.get("hora") ?? "");
  const { db } = await sesion("/agenda");
  if (!esId(servicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora)) redirect(con("/agenda", "error", "Completá el servicio, el día y la hora."));
  const { error } = await db.rpc("turno_anotar", { p_servicio: servicio, p_fecha_hora: `${fecha}T${hora}`, p_nombre: String(fd.get("nombre") ?? "").slice(0, 80), p_nota: String(fd.get("nota") ?? "").slice(0, 300) });
  if (error) redirect(con("/agenda", "error", mensaje(error)));
  revalidatePath("/", "layout");
  redirect(con("/agenda", "ok", "Turno anotado."));
}

export async function confirmarTurno(fd: FormData) {
  const id = fd.get("turno");
  const { db } = await sesion("/agenda");
  if (!esId(id)) redirect("/agenda");
  const { error } = await db.rpc("turno_confirmar", { p_turno: id });
  if (error) redirect(con("/agenda", "error", mensaje(error)));
  despacharAvisos();
  revalidatePath("/", "layout");
  redirect(con("/agenda", "ok", "Turno confirmado. Ya le avisamos."));
}

export async function cancelarTurno(fd: FormData) {
  const id = fd.get("turno"), ruta = fd.get("desde") === "agenda" ? "/agenda" : "/turnos";
  const { db } = await sesion(ruta);
  if (!esId(id)) redirect(ruta);
  const { error } = await db.rpc("turno_cancelar", { p_turno: id, p_motivo: String(fd.get("motivo") ?? "").slice(0, 300) });
  if (error) redirect(con(ruta, "error", mensaje(error)));
  despacharAvisos();
  revalidatePath("/", "layout");
  redirect(con(ruta, "ok", "Turno cancelado. La hora quedó libre."));
}

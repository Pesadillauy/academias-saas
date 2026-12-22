"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DURACIONES } from "@/dominio/mentoria";
import { aCentavos } from "@/dominio/publicidad";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { despacharAvisos } from "@/servicios/avisos";
import { iniciarCheckout } from "@/servicios/pagos";

const uuid = z.string().uuid();
const inicio = z.string().datetime({ offset: true });
const texto = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function volver(ruta: string, clave: "ok" | "error", mensaje: string): never {
  redirect(`${ruta}${ruta.includes("?") ? "&" : "?"}${clave}=${encodeURIComponent(mensaje)}`);
}

export async function guardarMentoria(fd: FormData) {
  const academia = texto(fd, "academia"), ruta = `/panel/mentorias?academia=${encodeURIComponent(academia)}`;
  const datos = z.object({
    duracion: z.coerce.number().refine((n) => (DURACIONES as readonly number[]).includes(n)),
    moneda: z.string().regex(/^[A-Z]{3}$/),
    descripcion: z.string().max(1000),
  }).safeParse({ duracion: texto(fd, "duracion"), moneda: texto(fd, "moneda"), descripcion: texto(fd, "descripcion") });
  // "1.500" es mil quinientos, igual que en el precio de los cursos.
  const precio = aCentavos(texto(fd, "precio").replace(/\.(?=\d{3}(\D|$))/g, ""));
  if (!uuid.safeParse(academia).success || !datos.success) volver(ruta, "error", "Revisá los datos de la mentoría");
  if (!precio) volver(ruta, "error", "Revisá el precio");
  const { error } = await (await crearClienteServidor()).rpc("guardar_mentoria", {
    p_academia: academia, p_activa: fd.get("activa") === "on", p_descripcion: datos.data.descripcion,
    p_duracion: datos.data.duracion, p_precio: precio, p_moneda: datos.data.moneda,
  });
  if (error) volver(ruta, "error", error.message);
  revalidatePath("/mentorias");
  volver(ruta, "ok", fd.get("activa") === "on" ? "Listo, tu mentoría ya se puede reservar" : "Guardado. Tu mentoría está pausada");
}

export async function reservarMentoria(fd: FormData) {
  const id = texto(fd, "mentoria");
  if (!uuid.safeParse(id).success) redirect("/mentorias");
  const cuando = inicio.safeParse(texto(fd, "inicio"));
  if (!cuando.success) volver(`/mentoria/${id}`, "error", "Elegí un día y una hora");
  let url: string;
  try {
    url = await iniciarCheckout({ mentoria: { id, inicio: cuando.data, pedido: texto(fd, "pedido").slice(0, 1000) }, visto: texto(fd, "precio_visto") });
  } catch (e) {
    return volver(`/mentoria/${id}`, "error", (e as Error).message);
  }
  redirect(url);
}

export async function moverMentoria(fd: FormData) {
  const id = uuid.parse(texto(fd, "reserva")), ruta = `/mentorias/${id}`;
  const cuando = inicio.safeParse(texto(fd, "inicio"));
  if (!cuando.success) volver(ruta, "error", "Elegí un día y una hora");
  const { error } = await (await crearClienteServidor()).rpc("mentoria_mover", { p_reserva: id, p_inicio: cuando.data });
  if (error) volver(ruta, "error", error.message);
  despacharAvisos();
  revalidatePath(ruta);
  volver(ruta, "ok", "Listo, quedó con el nuevo horario");
}

export async function cancelarMentoria(fd: FormData) {
  const id = uuid.parse(texto(fd, "reserva")), ruta = `/mentorias/${id}`;
  const { data, error } = await (await crearClienteServidor()).rpc("mentoria_cancelar", { p_reserva: id, p_motivo: texto(fd, "motivo") || null });
  if (error) volver(ruta, "error", error.message);
  despacharAvisos();
  revalidatePath(ruta);
  if (data === "cancelada") volver("/mentorias", "ok", "Reserva cancelada");
  volver(ruta, "ok", data === "por_devolver" ? "Cancelada. Vamos a devolverte el dinero por el mismo medio de pago" : "Le avisamos para que elija otro horario");
}

export async function corregirTrabajo(fd: FormData) {
  const id = uuid.parse(texto(fd, "reserva")), ruta = `/mentorias/${id}`;
  const { error } = await (await crearClienteServidor()).rpc("mentoria_devolver_trabajo", { p_reserva: id, p_texto: texto(fd, "texto").slice(0, 4000) });
  if (error) volver(ruta, "error", error.message);
  despacharAvisos();
  revalidatePath(ruta);
  volver(ruta, "ok", "Tu corrección ya le llegó");
}

/** Las ventas simuladas no tienen dónde devolverse: se anota la devolución igual que si la avisara la pasarela. */
export async function devolverSimulada(fd: FormData) {
  const db = await crearClienteServidor(), ruta = "/admin/mentorias";
  const { data: admin } = await db.rpc("es_admin");
  if (!admin) redirect("/");
  const servicio = crearClienteAdmin();
  const { data: t } = await servicio.from("transacciones").select("id_externo, ordenes!inner(mentoria_reservas!inner(id, estado))")
    .eq("proveedor", "demo").eq("tipo", "cobro").eq("ordenes.mentoria_reservas.id", uuid.parse(texto(fd, "reserva"))).eq("ordenes.mentoria_reservas.estado", "por_devolver").maybeSingle();
  if (!t) volver(ruta, "error", "Esta devolución ya no está pendiente");
  const { error } = await servicio.rpc("aplicar_reembolso", { p_proveedor: "demo", p_id_pago: t.id_externo });
  if (error) volver(ruta, "error", error.message);
  revalidatePath(ruta);
  volver(ruta, "ok", "Devolución anotada");
}

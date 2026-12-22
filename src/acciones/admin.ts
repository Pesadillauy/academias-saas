"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

async function clienteAdmin() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/ingresar?siguiente=/admin");
  const { data: p } = await supabase.from("perfiles").select("rol").eq("id", auth.user.id).single();
  if (p?.rol !== "admin") redirect("/");
  return supabase;
}
const volver = (ruta: string, error?: string): never => redirect(error ? `${ruta}?error=${encodeURIComponent(error)}` : `${ruta}?ok=1`);

export async function cambiarAcademia(formData: FormData) {
  const supabase = await clienteAdmin();
  const id = String(formData.get("id"));
  const campo = String(formData.get("campo"));
  const cambios = campo === "verificar" ? { verificada: formData.get("valor") === "1" } : { estado: formData.get("valor") === "suspendida" ? "suspendida" : "activa" };
  const { error } = await supabase.from("academias").update(cambios).eq("id", id);
  revalidatePath("/admin/academias");
  volver("/admin/academias", error?.message);
}

export async function moderarCurso(formData: FormData) {
  const supabase = await clienteAdmin();
  const id = String(formData.get("id"));
  const accion = String(formData.get("accion"));
  const cambios =
    accion === "aprobar" ? { estado: "publicado" } :
    accion === "rechazar" ? { estado: "borrador" } :
    accion === "archivar" ? { estado: "archivado" } :
    { destacado: accion === "destacar" };
  const { error } = await supabase.from("cursos").update(cambios).eq("id", id);
  revalidatePath("/admin/cursos");
  volver("/admin/cursos", error?.message);
}

export async function anularInvitacion(formData: FormData) {
  const supabase = await clienteAdmin();
  const { error } = await supabase.rpc("anular_invitacion", { p_invitado: String(formData.get("invitado")) });
  revalidatePath("/admin/invitaciones");
  volver("/admin/invitaciones", error?.message);
}

const RETIROS = "/admin/liquidaciones";
function volverRetiros(error?: string): never {
  revalidatePath(RETIROS);
  return volver(RETIROS, error);
}

export async function revisarCuentaCobro(formData: FormData) {
  const supabase = await clienteAdmin();
  const aprobar = formData.get("decision") === "aprobar";
  const motivo = String(formData.get("motivo") ?? "").trim();
  if (!aprobar && !motivo) volverRetiros("Indicá el motivo del rechazo de la cuenta");
  const { error } = await supabase.rpc("revisar_cuenta_cobro", { p_cuenta: String(formData.get("id")), p_aprobar: aprobar, p_motivo: motivo || null });
  volverRetiros(error?.message);
}

export async function aprobarRetiro(formData: FormData) {
  const supabase = await clienteAdmin();
  const { error } = await supabase.from("liquidaciones").update({ estado: "aprobada" }).eq("id", String(formData.get("id")));
  volverRetiros(error?.message);
}

export async function rechazarRetiro(formData: FormData) {
  const supabase = await clienteAdmin();
  const notas = String(formData.get("notas") ?? "").trim();
  if (!notas) volverRetiros("Indicá el motivo del rechazo");
  const { error } = await supabase.from("liquidaciones").update({ estado: "rechazada", notas }).eq("id", String(formData.get("id")));
  volverRetiros(error?.message);
}

/** Acciones sobre los retiros tildados: pasarlos a procesando o darlos por pagados. */
export async function procesarLote(formData: FormData) {
  const supabase = await clienteAdmin();
  const ids = formData.getAll("ids").map(String);
  if (ids.length === 0) volverRetiros("Tildá al menos un retiro");
  if (formData.get("accion") === "procesando") {
    const { error } = await supabase.from("liquidaciones").update({ estado: "procesando" }).in("id", ids).eq("estado", "aprobada");
    volverRetiros(error?.message);
  }
  const referencia = String(formData.get("referencia") ?? "").trim();
  if (!referencia) volverRetiros("Indicá el número de transferencia o lote");
  const { error } = await supabase.rpc("liquidar_lote", { p_liquidaciones: ids, p_referencia: referencia });
  volverRetiros(error?.message);
}

const EXTENSIONES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function subirComprobante(formData: FormData) {
  const supabase = await clienteAdmin();
  const id = String(formData.get("id"));
  const archivo = formData.get("comprobante");
  if (!(archivo instanceof File) || archivo.size === 0) return volverRetiros("Elegí el archivo del comprobante");
  const ext = EXTENSIONES[archivo.type];
  if (!ext || archivo.size > 5 * 1024 * 1024) return volverRetiros("El comprobante tiene que ser PDF, JPG, PNG o WebP de hasta 5 MB");
  const { data: l } = await supabase.from("liquidaciones").select("academia_id").eq("id", id).single();
  if (!l) return volverRetiros("Retiro inexistente");
  const ruta = `${l.academia_id}/${id}-${Date.now()}.${ext}`;
  const { error: errSubida } = await supabase.storage.from("comprobantes").upload(ruta, archivo, { contentType: archivo.type });
  if (errSubida) return volverRetiros(errSubida.message);
  const { error } = await supabase.rpc("adjuntar_comprobante", { p_liquidacion: id, p_ruta: ruta });
  volverRetiros(error?.message);
}

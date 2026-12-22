"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type ResultadoQuiz = { ok: true; puntaje: number; aprobado: boolean; intentosRestantes: number | null } | { ok: false; error: string };

export async function rendirQuiz(requisitoId: string, respuestas: Record<string, string[]>, ruta: string): Promise<ResultadoQuiz> {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("rendir_quiz", { p_requisito: requisitoId, p_respuestas: respuestas });
  if (error) return { ok: false, error: error.message };
  const r = (data as { puntaje: number; aprobado: boolean; intentos_restantes: number | null }[])[0];
  revalidatePath(ruta, "layout");
  return { ok: true, puntaje: Number(r.puntaje), aprobado: r.aprobado, intentosRestantes: r.intentos_restantes };
}

/** Módulos sin requisitos obligatorios: el alumno confirma que terminó y la base valida que le corresponda. */
export async function completarModulo(formData: FormData) {
  const ruta = String(formData.get("ruta") ?? "");
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("completar_modulo", { p_modulo: String(formData.get("modulo_id") ?? "") });
  revalidatePath(ruta, "layout");
  if (error && ruta.startsWith("/aula/")) redirect(`${ruta}?error=${encodeURIComponent("No pudimos completar el módulo. " + error.message)}`);
}

const archivoSchema = z.object({ path: z.string().min(3), mime: z.string(), bytes: z.number().int().nonnegative() });

export async function crearEntrega(entrada: { requisitoId: string; comentario: string; archivos: z.infer<typeof archivoSchema>[]; ruta: string }) {
  const datos = z.object({ requisitoId: z.uuid(), comentario: z.string().max(2000), archivos: z.array(archivoSchema).min(1, "Subí al menos un archivo").max(10), ruta: z.string() }).safeParse(entrada);
  if (!datos.success) return { ok: false as const, error: datos.error.issues[0]?.message ?? "Datos inválidos" };
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false as const, error: "Tu sesión expiró" };
  if (datos.data.archivos.some((a) => !a.path.startsWith(`${auth.user!.id}/${datos.data.requisitoId}/`))) return { ok: false as const, error: "Ruta de archivo inválida" };
  const { error } = await supabase.from("entregas").insert({ requisito_id: datos.data.requisitoId, perfil_id: auth.user.id, comentario_alumno: datos.data.comentario || null, archivos: datos.data.archivos });
  if (error) return { ok: false as const, error: error.message };
  revalidatePath(datos.data.ruta, "layout");
  return { ok: true as const };
}

export async function comentar(formData: FormData) {
  const moduloId = String(formData.get("modulo_id"));
  const contenido = String(formData.get("contenido") ?? "").trim();
  const ruta = String(formData.get("ruta"));
  if (!contenido) return;
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  await supabase.from("comentarios_modulo").insert({ modulo_id: moduloId, perfil_id: auth.user!.id, contenido: contenido.slice(0, 4000) });
  revalidatePath(ruta);
}

export async function guardarNota(formData: FormData) {
  const moduloId = String(formData.get("modulo_id"));
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  await supabase.from("notas_modulo").upsert({ perfil_id: auth.user!.id, modulo_id: moduloId, contenido: String(formData.get("contenido") ?? ""), actualizado_en: new Date().toISOString() });
  revalidatePath(String(formData.get("ruta")));
}

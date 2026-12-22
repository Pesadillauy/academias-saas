import "server-only";
import { crearClienteAdmin } from "@/lib/supabase/admin";

/**
 * Ejecuta `efecto` una sola vez por evento. Si falla, libera el registro para que el proveedor reintente.
 * Es para efectos que no se pueden repetir, como sumar minutos de asistencia; los pagos usan `procesarUnaVez`.
 */
export async function unaVez(ev: { proveedor: string; id: string; tipo: string; payload: unknown }, efecto: () => Promise<void>) {
  const db = crearClienteAdmin();
  const { data, error } = await db
    .from("eventos_webhook")
    .upsert({ proveedor: ev.proveedor, id_evento_externo: ev.id, tipo: ev.tipo, payload: ev.payload as object }, { onConflict: "proveedor,id_evento_externo", ignoreDuplicates: true })
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return { duplicado: true };
  try {
    await efecto();
  } catch (e) {
    await db.from("eventos_webhook").delete().eq("id", data.id);
    throw e;
  }
  await db.from("eventos_webhook").update({ procesado_en: new Date().toISOString() }).eq("id", data.id);
  return { duplicado: false };
}

/** 401 si la firma es inválida (no reintentar); 500 para que el proveedor reintente. */
export function respuestaDeError(origen: string, e: unknown) {
  const mensaje = e instanceof Error ? e.message : "Error";
  console.error(`[webhook ${origen}]`, mensaje);
  const firma = /firma/i.test(mensaje);
  return Response.json({ error: firma ? mensaje : "No se pudo procesar" }, { status: firma ? 401 : 500 });
}

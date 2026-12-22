import "server-only";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import type { RegistroEventos } from "@/servicios/idempotencia";

export interface EventoRecibido { proveedor: string; id: string; tipo: string; payload: unknown }

/**
 * Ejecuta `efecto` una sola vez por evento. Si falla, libera el registro para que el proveedor reintente.
 * Es para efectos que no se pueden repetir, como sumar minutos de asistencia; los pagos usan `procesarUnaVez`.
 */
export async function unaVez(ev: EventoRecibido, efecto: () => Promise<void>) {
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

/** Registro de eventos en `eventos_webhook` (unique proveedor + id de evento). */
export function registroEventos({ proveedor, ...evento }: EventoRecibido): RegistroEventos {
  const db = crearClienteAdmin();
  const fila = () => db.from("eventos_webhook");
  return {
    async registrar() {
      const { data: nuevo, error } = await fila()
        .upsert({ proveedor, id_evento_externo: evento.id, tipo: evento.tipo, payload: evento.payload as object }, { onConflict: "proveedor,id_evento_externo", ignoreDuplicates: true })
        .select("id")
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (nuevo) return "nuevo";
      const { data: previo, error: errPrevio } = await fila().select("procesado_en").eq("proveedor", proveedor).eq("id_evento_externo", evento.id).single();
      if (errPrevio) throw new Error(errPrevio.message);
      return previo.procesado_en ? "procesado" : "pendiente";
    },
    async terminar(fallo) {
      const { error } = await fila()
        .update(fallo ? { error: fallo } : { procesado_en: new Date().toISOString(), error: null })
        .eq("proveedor", proveedor).eq("id_evento_externo", evento.id);
      if (error) throw new Error(error.message);
    },
  };
}

/** 401 si la firma es inválida (no reintentar); 500 para que el proveedor reintente. */
export function respuestaDeError(origen: string, e: unknown) {
  const mensaje = e instanceof Error ? e.message : "Error";
  console.error(`[webhook ${origen}]`, mensaje);
  const firma = /firma/i.test(mensaje);
  return Response.json({ error: firma ? mensaje : "No se pudo procesar" }, { status: firma ? 401 : 500 });
}

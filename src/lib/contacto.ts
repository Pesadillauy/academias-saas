import "server-only";
import type { Empresa } from "@/dominio/empresa";
import { env } from "@/lib/env";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Enlace de WhatsApp con mensaje inicial, o null si todavía no hay número. */
export function enlaceWhatsapp(mensaje: string): string | null {
  return env.WHATSAPP_NUMERO ? `https://wa.me/${env.WHATSAPP_NUMERO}?text=${encodeURIComponent(mensaje)}` : null;
}

/** Datos de quien opera PulsoLook, cargados en /admin/empresa. Null mientras no haya empresa. */
export async function empresaCargada(): Promise<Empresa | null> {
  const { data } = await (await crearClienteServidor()).from("empresa").select("razon_social, rut, domicilio, correo, factura_desde").maybeSingle<Empresa>();
  return data;
}

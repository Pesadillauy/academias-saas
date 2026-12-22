import "server-only";
import { env } from "@/lib/env";

/** Enlace de WhatsApp con mensaje inicial, o null si todavía no hay número. */
export function enlaceWhatsapp(mensaje: string): string | null {
  return env.WHATSAPP_NUMERO ? `https://wa.me/${env.WHATSAPP_NUMERO}?text=${encodeURIComponent(mensaje)}` : null;
}

export const titularLegal = () => ({
  nombre: process.env.LEGAL_TITULAR?.trim() || null,
  identificacion: process.env.LEGAL_IDENTIFICACION?.trim() || null,
  domicilio: process.env.LEGAL_DOMICILIO?.trim() || null,
  correo: process.env.LEGAL_CORREO?.trim() || null,
});

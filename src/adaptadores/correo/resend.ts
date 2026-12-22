import { env } from "@/lib/env";
import type { AdaptadorCorreo } from "./tipos";

export const correoResend: AdaptadorCorreo = {
  nombre: "resend",
  async enviar({ para, asunto, html, texto, clave }) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": clave },
      body: JSON.stringify({ from: env.CORREO_REMITENTE, to: para, subject: asunto, html, text: texto, ...(env.CORREO_RESPUESTA ? { reply_to: env.CORREO_RESPUESTA } : {}) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`Resend ${r.status}`);
  },
};

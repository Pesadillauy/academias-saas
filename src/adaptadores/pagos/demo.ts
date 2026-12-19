import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import type { AdaptadorPagos, EventoPago } from "./tipos";

/**
 * Proveedor de pagos simulado para desarrollo: el checkout es una página local
 * (/checkout/demo) que dispara el webhook firmado con DEMO_WEBHOOK_SECRET.
 */
export function firmarDemo(cuerpo: string) {
  return createHmac("sha256", env.DEMO_WEBHOOK_SECRET).update(cuerpo).digest("hex");
}

export const pagosDemo: AdaptadorPagos = {
  nombre: "demo",
  async crearCheckout(item) {
    return { idExterno: `demo_${item.ordenId}`, urlPago: `/checkout/demo?orden=${item.ordenId}` };
  },
  async interpretarWebhook({ cuerpo, headers }) {
    const firma = headers.get("x-demo-firma") ?? "";
    const esperada = firmarDemo(cuerpo);
    if (firma.length !== esperada.length || !timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) {
      throw new Error("Firma demo inválida");
    }
    const d = JSON.parse(cuerpo) as { id: string; orden_id: string; aprobado: boolean; monto_centavos: number; moneda: string };
    const evento: EventoPago = {
      idEvento: d.id,
      tipo: d.aprobado ? "pago_aprobado" : "pago_rechazado",
      ordenId: d.orden_id,
      idPagoExterno: d.id,
      montoCentavos: d.monto_centavos,
      moneda: d.moneda,
      comisionProveedorCentavos: Math.round(d.monto_centavos * 0.05),
      crudo: d,
    };
    return evento;
  },
};

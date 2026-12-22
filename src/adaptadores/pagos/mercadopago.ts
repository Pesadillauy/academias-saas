import { createHmac } from "node:crypto";
import { cobrosDePrueba, env } from "@/lib/env";
import { CUOTAS_MAXIMAS, type AdaptadorPagos, type EventoPago } from "./tipos";

const API = "https://api.mercadopago.com";

async function mp<T>(ruta: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API}${ruta}`, {
    ...init,
    headers: { Authorization: `Bearer ${env.MERCADOPAGO_ACCESS_TOKEN}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`Mercado Pago ${r.status}: ${await r.text()}`);
  return r.json() as Promise<T>;
}

/**
 * Mercado Pago:
 *  - Cursos: Checkout Pro (preferences).
 *  - Planes: Suscripciones (preapproval) con external_reference = orden.
 *  - Webhook: valida x-signature (HMAC-SHA256 de "id:<data.id>;request-id:<x-request-id>;ts:<ts>;").
 * Validar en sandbox antes de producción.
 */
export const pagosMercadoPago: AdaptadorPagos = {
  nombre: "mercadopago",
  async crearCheckout(item) {
    if (item.modalidad === "recurrente") {
      const s = await mp<{ id: string; init_point: string }>("/preapproval", {
        method: "POST",
        body: JSON.stringify({
          reason: item.titulo,
          external_reference: item.ordenId,
          payer_email: item.compradorEmail,
          back_url: item.urlExito,
          auto_recurring: {
            frequency: item.intervalo === "anio" ? 12 : 1,
            frequency_type: "months",
            transaction_amount: item.montoCentavos / 100,
            currency_id: item.moneda,
          },
          status: "pending",
        }),
      });
      return { idExterno: s.id, urlPago: s.init_point };
    }
    const p = await mp<{ id: string; init_point: string }>("/checkout/preferences", {
      method: "POST",
      body: JSON.stringify({
        items: [{ id: item.ordenId, title: item.titulo, quantity: 1, unit_price: item.montoCentavos / 100, currency_id: item.moneda }],
        external_reference: item.ordenId,
        // Con credenciales de prueba el comprador también tiene que ser de prueba: no se manda el correo real.
        payer: item.compradorEmail && !cobrosDePrueba ? { email: item.compradorEmail } : undefined,
        back_urls: { success: item.urlExito, failure: item.urlFallo, pending: item.urlExito },
        payment_methods: { installments: CUOTAS_MAXIMAS },
        auto_return: "approved",
        notification_url: item.urlWebhook,
      }),
    });
    return { idExterno: p.id, urlPago: p.init_point };
  },

  async interpretarWebhook({ cuerpo, headers, url }) {
    const body = JSON.parse(cuerpo || "{}") as { id?: string | number; type?: string; action?: string; data?: { id?: string } };
    const dataId = String(body.data?.id ?? url.searchParams.get("data.id") ?? "");
    if (env.MERCADOPAGO_WEBHOOK_SECRET) {
      const partes = Object.fromEntries((headers.get("x-signature") ?? "").split(",").map((p) => p.trim().split("=") as [string, string]));
      const manifiesto = `id:${dataId.toLowerCase()};request-id:${headers.get("x-request-id") ?? ""};ts:${partes.ts};`;
      const esperada = createHmac("sha256", env.MERCADOPAGO_WEBHOOK_SECRET).update(manifiesto).digest("hex");
      if (esperada !== partes.v1) throw new Error("Firma de Mercado Pago inválida");
    }
    const idEvento = `${body.type ?? "evento"}:${body.id ?? dataId}:${body.action ?? ""}`;

    if (body.type === "payment") {
      const pago = await mp<{
        id: number; status: string; external_reference: string; transaction_amount: number; currency_id: string;
        fee_details?: { amount: number; fee_payer?: string }[];
      }>(`/v1/payments/${dataId}`);
      // El interés de las cuotas lo paga el comprador: no se descuenta de la venta.
      const comision = (pago.fee_details ?? []).filter((f) => f.fee_payer !== "payer").reduce((s, f) => s + f.amount, 0);
      const tipo: EventoPago["tipo"] =
        pago.status === "approved" ? "pago_aprobado" : pago.status === "refunded" ? "reembolso" : pago.status === "charged_back" ? "contracargo" : pago.status === "rejected" ? "pago_rechazado" : "ignorado";
      return {
        idEvento, tipo, ordenId: pago.external_reference, idPagoExterno: String(pago.id),
        montoCentavos: Math.round(pago.transaction_amount * 100), moneda: pago.currency_id,
        comisionProveedorCentavos: Math.round(comision * 100), crudo: body,
      };
    }
    if (body.type === "subscription_preapproval") {
      const s = await mp<{ id: string; status: string; external_reference: string; next_payment_date?: string }>(`/preapproval/${dataId}`);
      const estado = s.status === "authorized" ? "activa" : s.status === "paused" ? "en_mora" : "cancelada";
      return { idEvento, tipo: "suscripcion_actualizada", ordenId: s.external_reference, idSuscripcionExterna: s.id, estadoSuscripcion: estado, periodoFin: s.next_payment_date, crudo: body };
    }
    return { idEvento, tipo: "ignorado", crudo: body };
  },
};

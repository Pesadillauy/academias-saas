import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import type { AdaptadorPagos, EventoPago } from "./tipos";

/** Codifica objetos anidados como form-urlencoded al estilo Stripe (a[b][c]=x). */
function formulario(obj: Record<string, unknown>, prefijo = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    if (v === undefined || v === null) return [];
    const clave = prefijo ? `${prefijo}[${k}]` : k;
    if (typeof v === "object") return formulario(v as Record<string, unknown>, clave);
    return [`${encodeURIComponent(clave)}=${encodeURIComponent(String(v))}`];
  });
}

async function stripe<T>(ruta: string, cuerpo?: Record<string, unknown>): Promise<T> {
  const r = await fetch(`https://api.stripe.com/v1${ruta}`, {
    method: cuerpo ? "POST" : "GET",
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: cuerpo ? formulario(cuerpo).join("&") : undefined,
  });
  if (!r.ok) throw new Error(`Stripe ${r.status}: ${await r.text()}`);
  return r.json() as Promise<T>;
}

/** Lo que cobró Stripe, en la moneda de la venta. El evento de checkout no lo trae. */
async function comisionStripe(pago?: string): Promise<number> {
  if (!pago) return 0;
  const p = await stripe<{ latest_charge?: { balance_transaction?: { fee: number; exchange_rate: number | null } | null } | null }>(
    `/payment_intents/${encodeURIComponent(pago)}?expand[]=latest_charge.balance_transaction`,
  );
  const t = p.latest_charge?.balance_transaction;
  if (!t) throw new Error("Stripe todavía no informó su comisión");
  return Math.round(t.fee / (t.exchange_rate ?? 1));
}

/** Stripe Checkout (pago único o suscripción). Webhook firmado con Stripe-Signature. */
export const pagosStripe: AdaptadorPagos = {
  nombre: "stripe",
  async crearCheckout(item) {
    const recurrente = item.modalidad === "recurrente";
    const s = await stripe<{ id: string; url: string }>("/checkout/sessions", {
      mode: recurrente ? "subscription" : "payment",
      success_url: item.urlExito,
      cancel_url: item.urlFallo,
      client_reference_id: item.ordenId,
      customer_email: item.compradorEmail,
      metadata: { orden_id: item.ordenId },
      ...(recurrente ? { subscription_data: { metadata: { orden_id: item.ordenId } } } : { payment_intent_data: { metadata: { orden_id: item.ordenId } } }),
      line_items: {
        0: {
          quantity: 1,
          price_data: {
            currency: item.moneda.toLowerCase(),
            unit_amount: item.montoCentavos,
            product_data: { name: item.titulo },
            ...(recurrente ? { recurring: { interval: item.intervalo === "anio" ? "year" : "month" } } : {}),
          },
        },
      },
    });
    return { idExterno: s.id, urlPago: s.url };
  },

  async interpretarWebhook({ cuerpo, headers }) {
    const cabecera = headers.get("stripe-signature") ?? "";
    const partes = Object.fromEntries(cabecera.split(",").map((p) => p.split("=") as [string, string]));
    const esperada = createHmac("sha256", env.STRIPE_WEBHOOK_SECRET ?? "").update(`${partes.t}.${cuerpo}`).digest("hex");
    if (!partes.v1 || partes.v1.length !== esperada.length || !timingSafeEqual(Buffer.from(partes.v1), Buffer.from(esperada))) {
      throw new Error("Firma de Stripe inválida");
    }
    if (Math.abs(Date.now() / 1000 - Number(partes.t)) > 300) throw new Error("Webhook de Stripe vencido");

    interface ObjStripe {
      id: string; status?: string; payment_status?: string; metadata?: { orden_id?: string }; client_reference_id?: string;
      payment_intent?: string; invoice?: string; subscription?: string; amount_total?: number; amount_refunded?: number;
      currency?: string; current_period_end?: number;
    }
    const ev = JSON.parse(cuerpo) as { id: string; type: string; data: { object: ObjStripe } };
    const o = ev.data.object;
    switch (ev.type) {
      case "checkout.session.completed":
        if (o.payment_status !== "paid") return { idEvento: ev.id, tipo: "ignorado", crudo: ev };
        return {
          idEvento: ev.id, tipo: "pago_aprobado", ordenId: o.metadata?.orden_id ?? o.client_reference_id,
          idPagoExterno: o.payment_intent ?? o.invoice ?? o.id, idSuscripcionExterna: o.subscription ?? undefined,
          montoCentavos: o.amount_total, moneda: String(o.currency).toUpperCase(), comisionProveedorCentavos: await comisionStripe(o.payment_intent), crudo: ev,
        } satisfies EventoPago;
      case "charge.refunded":
        return { idEvento: ev.id, tipo: "reembolso", ordenId: o.metadata?.orden_id, idPagoExterno: o.payment_intent, montoCentavos: o.amount_refunded, moneda: String(o.currency).toUpperCase(), crudo: ev };
      // El contracargo se descuenta cuando se pierde la disputa.
      case "charge.dispute.closed":
        if (o.status !== "lost") return { idEvento: ev.id, tipo: "ignorado", crudo: ev };
        return { idEvento: ev.id, tipo: "contracargo", idPagoExterno: o.payment_intent, crudo: ev };
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const estado = o.status === "active" || o.status === "trialing" ? "activa" : o.status === "past_due" ? "en_mora" : "cancelada";
        return { idEvento: ev.id, tipo: "suscripcion_actualizada", ordenId: o.metadata?.orden_id, idSuscripcionExterna: o.id, estadoSuscripcion: estado, periodoFin: o.current_period_end ? new Date(o.current_period_end * 1000).toISOString() : undefined, crudo: ev };
      }
      default:
        return { idEvento: ev.id, tipo: "ignorado", crudo: ev };
    }
  },
};

import { env } from "@/lib/env";
import { pagosDemo } from "./demo";
import { pagosMercadoPago } from "./mercadopago";
import { pagosStripe } from "./stripe";
import type { AdaptadorPagos, ProveedorPago } from "./tipos";

const registro: Record<ProveedorPago, AdaptadorPagos> = { demo: pagosDemo, mercadopago: pagosMercadoPago, stripe: pagosStripe };

export function adaptadorPagos(nombre: ProveedorPago = env.PROVEEDOR_PAGOS): AdaptadorPagos {
  return registro[nombre];
}

/** Regla simple: monedas LATAM → Mercado Pago; resto → Stripe (si están configurados). */
export function proveedorParaMoneda(moneda: string): ProveedorPago {
  if (env.PROVEEDOR_PAGOS === "demo") return "demo";
  const latam = ["ARS", "UYU", "MXN", "BRL", "CLP", "COP", "PEN"];
  if (latam.includes(moneda) && env.MERCADOPAGO_ACCESS_TOKEN) return "mercadopago";
  if (env.STRIPE_SECRET_KEY) return "stripe";
  return env.PROVEEDOR_PAGOS;
}
export { CUOTAS_MAXIMAS } from "./tipos";
export type { AdaptadorPagos, EventoPago, ItemCheckout, ProveedorPago } from "./tipos";

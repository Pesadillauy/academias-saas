import { env } from "@/lib/env";
import { cobrosDemo } from "./demo";
import { cobrosMercadoPago } from "./mercadopago";
import type { AdaptadorCobros } from "./tipos";

export const adaptadorCobros = (): AdaptadorCobros => (env.PROVEEDOR_PAGOS === "demo" ? cobrosDemo : cobrosMercadoPago);
export type { AdaptadorCobros, Credenciales, PagoVendedor } from "./tipos";

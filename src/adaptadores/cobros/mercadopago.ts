import { createHmac, timingSafeEqual } from "node:crypto";
import { CUOTAS_MAXIMAS } from "@/adaptadores/pagos/tipos";
import { cobrosDePrueba, env } from "@/lib/env";
import type { AdaptadorCobros, Credenciales, PagoVendedor } from "./tipos";

const API = "https://api.mercadopago.com";

async function mp<T>(ruta: string, acceso?: string, cuerpo?: object, clave?: string): Promise<T> {
  const r = await fetch(API + ruta, {
    method: cuerpo ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(acceso ? { Authorization: `Bearer ${acceso}` } : {}), ...(clave ? { "X-Idempotency-Key": clave } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`Mercado Pago ${r.status}: ${(await r.text()).slice(0, 500)}`);
  return r.json() as Promise<T>;
}

interface Token { access_token: string; refresh_token: string; expires_in: number; user_id: number }
async function pedirToken(datos: object): Promise<Credenciales> {
  const t = await mp<Token>("/oauth/token", undefined, { client_id: env.MERCADOPAGO_CLIENT_ID, client_secret: env.MERCADOPAGO_CLIENT_SECRET, ...datos });
  return { acceso: t.access_token, refresco: t.refresh_token, cuenta: String(t.user_id), venceEn: new Date(Date.now() + t.expires_in * 1000).toISOString() };
}

interface Pago { id: number; status: string; external_reference: string | null; transaction_amount: number; currency_id: string; fee_details?: { type?: string; amount: number; fee_payer?: string }[] }
const ESTADOS: Record<string, PagoVendedor["estado"]> = { approved: "aprobado", refunded: "reembolsado", charged_back: "reembolsado", rejected: "rechazado", cancelled: "rechazado" };
const centavos = (n: number) => Math.round(n * 100);
const normalizar = (p: Pago): PagoVendedor => ({
  id: String(p.id), estado: ESTADOS[p.status] ?? "pendiente", pedidoId: p.external_reference, montoCentavos: centavos(p.transaction_amount), moneda: p.currency_id,
  // application_fee es la comisión de PulsoLook; el interés de las cuotas lo paga quien compra.
  costoCentavos: centavos((p.fee_details ?? []).filter((f) => f.type !== "application_fee" && f.fee_payer !== "payer").reduce((s, f) => s + f.amount, 0)),
});

/** Split de pagos 1:1 de Mercado Pago con Checkout Pro: https://www.mercadopago.com.uy/developers/en/docs/split-payments */
export const cobrosMercadoPago: AdaptadorCobros = {
  nombre: "mercadopago",
  get listo() { return Boolean(env.MERCADOPAGO_CLIENT_ID && env.MERCADOPAGO_CLIENT_SECRET); },
  get secreto() { return env.MERCADOPAGO_CLIENT_SECRET ?? ""; },
  urlConexion({ estado, desafio, vuelta }) {
    return "https://auth.mercadopago.com.uy/authorization?" + new URLSearchParams({
      client_id: env.MERCADOPAGO_CLIENT_ID ?? "", response_type: "code", platform_id: "mp", state: estado, redirect_uri: vuelta, code_challenge: desafio, code_challenge_method: "S256",
    });
  },
  conectar: ({ codigo, verificador, vuelta }) =>
    pedirToken({ grant_type: "authorization_code", code: codigo, code_verifier: verificador, redirect_uri: vuelta, ...(cobrosDePrueba ? { test_token: true } : {}) }),
  renovar: (refresco) => pedirToken({ grant_type: "refresh_token", refresh_token: refresco }),
  async crearCobro(acceso, c) {
    const p = await mp<{ id: string; init_point: string }>("/checkout/preferences", acceso, {
      items: [{ id: c.pedidoId, title: c.titulo, quantity: 1, unit_price: c.montoCentavos / 100, currency_id: c.moneda }],
      external_reference: c.pedidoId,
      marketplace_fee: c.comisionCentavos / 100,
      payer: c.compradorEmail && !cobrosDePrueba ? { email: c.compradorEmail } : undefined,
      back_urls: { success: c.urlVuelta, failure: c.urlVuelta, pending: c.urlVuelta },
      auto_return: "approved",
      notification_url: c.urlWebhook,
      payment_methods: { installments: CUOTAS_MAXIMAS },
      expires: true, expiration_date_from: new Date().toISOString(), expiration_date_to: c.venceEn,
    });
    return { idExterno: p.id, urlPago: p.init_point };
  },
  leerPago: async (acceso, id) => normalizar(await mp<Pago>(`/v1/payments/${encodeURIComponent(id)}`, acceso)),
  async pagosDe(acceso, pedidoId) {
    const r = await mp<{ results: Pago[] }>("/v1/payments/search?" + new URLSearchParams({ external_reference: pedidoId, sort: "date_created", criteria: "desc" }), acceso);
    return r.results.map(normalizar);
  },
  // Devuelve todo. Mercado Pago resta a cada uno lo suyo: al vendedor su parte y a PulsoLook la comisión.
  async devolver(acceso, idPago) { await mp(`/v1/payments/${encodeURIComponent(idPago)}/refunds`, acceso, {}, `devolver-${idPago}`); },
  leerAviso({ cuerpo, headers, url }) {
    const b = JSON.parse(cuerpo || "{}") as { type?: string; data?: { id?: string | number } };
    const id = String(b.data?.id ?? url.searchParams.get("data.id") ?? "");
    if (env.MERCADOPAGO_WEBHOOK_SECRET) {
      const partes = Object.fromEntries((headers.get("x-signature") ?? "").split(",").map((p) => p.trim().split("=") as [string, string]));
      const esperada = createHmac("sha256", env.MERCADOPAGO_WEBHOOK_SECRET).update(`id:${id.toLowerCase()};request-id:${headers.get("x-request-id") ?? ""};ts:${partes.ts};`).digest("hex");
      if (partes.v1?.length !== esperada.length || !timingSafeEqual(Buffer.from(partes.v1), Buffer.from(esperada))) throw new Error("Firma de Mercado Pago inválida");
    }
    return (b.type ?? url.searchParams.get("type")) === "payment" && /^\d+$/.test(id) ? { idPago: id } : null;
  },
};

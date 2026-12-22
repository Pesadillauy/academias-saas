import { afterEach, describe, expect, it, vi } from "vitest";
import { pagosMercadoPago } from "./mercadopago";

const responder = (datos: object) => {
  const f = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => new Response(JSON.stringify(datos)));
  vi.stubGlobal("fetch", f);
  return f;
};
afterEach(() => vi.unstubAllGlobals());

const item = { ordenId: "o1", titulo: "Curso", montoCentavos: 1500000, moneda: "UYU", urlExito: "https://x/ok", urlFallo: "https://x/no", urlWebhook: "https://x/wh" };

describe("Mercado Pago en cuotas", () => {
  it("un curso se puede pagar en hasta 12 cuotas", async () => {
    const f = responder({ id: "p1", init_point: "https://mp/p1" });
    await pagosMercadoPago.crearCheckout({ ...item, modalidad: "unico" });
    const [url, init] = f.mock.calls[0];
    expect(url).toContain("/checkout/preferences");
    expect(JSON.parse(String(init?.body))).toMatchObject({ payment_methods: { installments: 12 }, items: [{ unit_price: 15000 }] });
  });
  it("un plan mensual no lleva cuotas", async () => {
    const f = responder({ id: "s1", init_point: "https://mp/s1" });
    await pagosMercadoPago.crearCheckout({ ...item, modalidad: "recurrente", intervalo: "mes" });
    expect(String(f.mock.calls[0][1]?.body)).not.toContain("installments");
  });
  it("el interés que paga el comprador no se descuenta de la venta", async () => {
    responder({
      id: 9, status: "approved", external_reference: "o1", transaction_amount: 15000, currency_id: "UYU", installments: 12,
      transaction_details: { total_paid_amount: 18000 },
      fee_details: [{ type: "financing_fee", fee_payer: "payer", amount: 3000 }, { type: "mercadopago_fee", fee_payer: "collector", amount: 900 }],
    });
    const ev = await pagosMercadoPago.interpretarWebhook({ cuerpo: JSON.stringify({ id: 1, type: "payment", data: { id: "9" } }), headers: new Headers(), url: new URL("https://x/wh") });
    expect(ev).toMatchObject({ tipo: "pago_aprobado", montoCentavos: 1500000, comisionProveedorCentavos: 90000 });
  });
  it("en modo de prueba no manda el correo real de quien compra", async () => {
    const f = responder({ id: "p1", init_point: "https://mp/p1" });
    await pagosMercadoPago.crearCheckout({ ...item, compradorEmail: "real@ejemplo.com", modalidad: "unico" });
    expect(String(f.mock.calls[0][1]?.body)).not.toContain("real@ejemplo.com");
  });
});

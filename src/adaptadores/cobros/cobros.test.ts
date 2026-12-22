import { afterEach, describe, expect, it, vi } from "vitest";
import { cifrar, descifrar } from "@/lib/cifrado";
import { cobrosDemo, idPagoDemo } from "./demo";
import { cobrosMercadoPago as mp } from "./mercadopago";

const responder = (datos: object) => {
  const f = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => new Response(JSON.stringify(datos)));
  vi.stubGlobal("fetch", f);
  return f;
};
afterEach(() => vi.unstubAllGlobals());

describe("cobro repartido con Mercado Pago", () => {
  it("cobra con la cuenta del vendedor y separa la comisión", async () => {
    const f = responder({ id: "p1", init_point: "https://mp/p1" });
    await mp.crearCobro("TOKEN-VENDEDOR", { pedidoId: "ped", titulo: "Pedido 1001", montoCentavos: 220000, comisionCentavos: 20000, moneda: "UYU", venceEn: "2027-01-01T00:00:00Z", urlVuelta: "https://x/v", urlWebhook: "https://x/w" });
    const [url, init] = f.mock.calls[0];
    expect(url).toContain("/checkout/preferences");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer TOKEN-VENDEDOR" });
    expect(JSON.parse(String(init?.body))).toMatchObject({ marketplace_fee: 200, external_reference: "ped", items: [{ unit_price: 2200 }], expires: true });
  });
  it("el costo del cobro no incluye la comisión de PulsoLook ni el interés del comprador", async () => {
    responder({ id: 9, status: "approved", external_reference: "ped", transaction_amount: 2200, currency_id: "UYU",
      fee_details: [{ type: "mercadopago_fee", fee_payer: "collector", amount: 132 }, { type: "application_fee", fee_payer: "collector", amount: 200 }, { type: "financing_fee", fee_payer: "payer", amount: 50 }] });
    expect(await mp.leerPago("t", "9")).toEqual({ id: "9", estado: "aprobado", pedidoId: "ped", montoCentavos: 220000, moneda: "UYU", costoCentavos: 13200 });
  });
  it("un contracargo cuenta como dinero devuelto", async () => {
    responder({ id: 9, status: "charged_back", external_reference: "ped", transaction_amount: 1, currency_id: "UYU" });
    expect((await mp.leerPago("t", "9")).estado).toBe("reembolsado");
  });
  it("repetir una devolución usa la misma clave", async () => {
    const f = responder({ id: 1 });
    await mp.devolver("t", "9");
    expect(f.mock.calls[0][1]?.headers).toMatchObject({ "X-Idempotency-Key": "devolver-9" });
  });
});

it("el pago simulado no se puede alterar", async () => {
  const id = idPagoDemo("ped", 100, "UYU", true);
  expect(await cobrosDemo.leerPago("", id)).toMatchObject({ pedidoId: "ped", montoCentavos: 100, estado: "aprobado" });
  await expect(cobrosDemo.leerPago("", id.replace("|100|", "|999|"))).rejects.toThrow("Firma");
});

it("las credenciales guardadas solo se abren con el secreto del servidor", () => {
  const c = cifrar("APP_USR-123", "secreto");
  expect(c).not.toContain("APP_USR");
  expect(descifrar(c, "secreto")).toBe("APP_USR-123");
  expect(() => descifrar(c, "otro")).toThrow();
});

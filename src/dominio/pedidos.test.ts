import { describe, expect, it } from "vitest";
import { costoEnvio, leerCobro, leerCompra, paraVendedor, puedeArrepentirse, rutValido, vencido } from "./pedidos";

const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

describe("arrepentimiento", () => {
  // 23:30 del 5 en Uruguay ya es 6 en hora universal.
  const entregado = { estado: "entregado" as const, entregado_en: "2027-01-06T02:30:00Z" };
  it("cuenta 10 días corridos con el día de Uruguay, hasta el final del último", () => {
    expect(puedeArrepentirse(entregado, new Date("2027-01-16T02:59:00Z"))).toBe(true);
    expect(puedeArrepentirse(entregado, new Date("2027-01-16T03:01:00Z"))).toBe(false);
  });
  it("antes de la entrega siempre se puede, y después de pedirlo no", () => {
    expect(puedeArrepentirse({ estado: "enviado", entregado_en: null })).toBe(true);
    expect(puedeArrepentirse({ estado: "devolucion", entregado_en: null })).toBe(false);
    expect(puedeArrepentirse({ estado: "pendiente", entregado_en: null })).toBe(false);
  });
});

it("el envío es gratis desde el importe elegido", () => {
  const t = { envio_centavos: 20000, envio_gratis_desde: 300000, retiro: "Local" };
  expect([costoEnvio(t, "envio", 299999), costoEnvio(t, "envio", 300000), costoEnvio(t, "retiro", 100)]).toEqual([20000, 0, 0]);
});

it("RUT con dígito de control", () => {
  expect(rutValido("211003420017")).toBe(true);
  expect(rutValido("211003420018")).toBe(false);
  expect(rutValido("21100342001")).toBe(false);
});

describe("datos de cobro", () => {
  const base = { razon_social: "Insumos SAS", rut: "21.100342.0017", domicilio: "18 de Julio 1234", correo: "ventas@insumos.uy", envia: "on", envio: "250" };
  it("acepta el RUT con puntos y el envío gratis", () => {
    expect(leerCobro(fd(base))).toEqual({ datos: { fiscales: { razon_social: "Insumos SAS", rut: "211003420017", domicilio: "18 de Julio 1234", correo: "ventas@insumos.uy" }, entrega: { envio_centavos: 25000, envio_gratis_desde: null, retiro: null } } });
    expect(leerCobro(fd({ ...base, envio: "0" }))).toMatchObject({ datos: { entrega: { envio_centavos: 0 } } });
  });
  it("pide una forma de entrega completa", () => {
    expect(leerCobro(fd({ ...base, envia: "" }))).toHaveProperty("error");
    expect(leerCobro(fd({ ...base, envio: "gratis" }))).toHaveProperty("error");
    expect(leerCobro(fd({ ...base, retira: "on" }))).toHaveProperty("error");
  });
});

describe("compra", () => {
  const base = { vendedor: "v", items: `[{"id":"${"a".repeat(8)}-0000-0000-0000-000000000000","cantidad":2}]`, entrega: "envio", nombre: "Ana", telefono: "099 123 456", direccion: "Rivera 100", ciudad: "Salto", departamento: "Salto", acepto: "on", total: "500" };
  it("lee una compra completa", () => expect(leerCompra(fd(base))).toMatchObject({ compra: { total: 500, entrega: "envio", datos: { ciudad: "Salto" } } }));
  it("para retirar no pide dirección", () => expect(leerCompra(fd({ ...base, entrega: "retiro", direccion: "" }))).toHaveProperty("compra"));
  it("rechaza lo incompleto", () => {
    for (const cambio of [{ items: "[]" }, { items: "x" }, { items: '[{"id":"1","cantidad":1}]' }, { departamento: "Otro" }, { telefono: "1" }, { acepto: "" }]) expect(leerCompra(fd({ ...base, ...cambio } as Record<string, string>))).toHaveProperty("error");
  });
});

it("al vendedor le queda el total menos la comisión y el costo del cobro", () => expect(paraVendedor({ total_centavos: 220000, comision_centavos: 20000, costo_cobro_centavos: 13200 })).toBe(186800));
it("un pedido pagado no vence", () => {
  expect(vencido({ estado: "pendiente", vence_en: "2020-01-01" })).toBe(true);
  expect(vencido({ estado: "pagado", vence_en: "2020-01-01" })).toBe(false);
});

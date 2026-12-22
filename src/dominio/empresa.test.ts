import { expect, it } from "vitest";
import { comprobante, leerEmpresa, planilla, totalesFacturas, type Factura } from "./empresa";

const fila = (f: Partial<Factura>): Factura => ({ concepto: "plan", fecha: null, receptor: "Ana", razon_social: null, documento: null, domicilio: null, correo: null, moneda: "UYU", operaciones: 1, vendido_centavos: 39000, importe_centavos: 39000, ...f });
const RUT = "211003420017";
const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries({ razon_social: "Pulso", rut: RUT, domicilio: "Calle 123", correo: "a@b.uy", ...o })) f.set(k, v); return f; };

it("lee los datos de la empresa", () => {
  expect(leerEmpresa(fd({ rut: "21-1003420017" }))).toEqual({ datos: { razon_social: "Pulso", rut: RUT, domicilio: "Calle 123", correo: "a@b.uy", factura_desde: null } });
  expect(leerEmpresa(fd({ factura_desde: "2027-03-01" }))).toMatchObject({ datos: { factura_desde: "2027-03-01" } });
  for (const mal of [{ razon_social: "" }, { rut: "211003420018" }, { domicilio: "x" }, { correo: "a" }, { factura_desde: "2027-13-45" }]) expect(leerEmpresa(fd(mal as unknown as Record<string, string>))).toHaveProperty("error");
});

it("elige el comprobante", () => {
  expect(comprobante(fila({ documento: `RUT ${RUT}` }))).toBe("e-Factura");
  expect(comprobante(fila({ documento: "CPF 123" }))).toBe("e-Ticket");
  expect(comprobante(fila({ importe_centavos: -1 }))).toBe("Nota de crédito de e-Ticket");
  expect(comprobante(fila({ importe_centavos: 0 }))).toBeNull();
});

it("suma por moneda", () => {
  expect(totalesFacturas([fila({}), fila({ importe_centavos: -9000 }), fila({ moneda: "USD", importe_centavos: 500 })])).toEqual([{ moneda: "UYU", centavos: 30000 }, { moneda: "USD", centavos: 500 }]);
});

it("arma la planilla sin fórmulas ajenas", () => {
  const [, a, ...resto] = planilla([fila({ receptor: '=1+1;"x"', fecha: "2027-04-01T01:00:00Z", importe_centavos: 39050 }), fila({ importe_centavos: 0 })]).split("\r\n");
  expect(a).toContain(`"2027-03-31";"'=1+1;""x"""`);
  expect(a.endsWith(";390,00;390,50")).toBe(true);
  expect(resto).toEqual([]);
});

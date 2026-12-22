import { describe, expect, it } from "vitest";
import { calcularComision } from "./calcular";

describe("calcularComision", () => {
  it("plan Inicial 20 % sobre la venta neta: el creador absorbe la comisión del proveedor", () => {
    const r = calcularComision({ brutoCentavos: 100_00, comisionPlanBps: 2000, comisionProveedorCentavos: 6_00 });
    expect(r.comisionPlataformaCentavos).toBe(18_80);
    expect(r.netoCreadorCentavos).toBe(75_20);
  });
  it("plan Estudio 8 %", () => {
    const r = calcularComision({ brutoCentavos: 50_000_00, comisionPlanBps: 800, comisionProveedorCentavos: 0 });
    expect(r.netoCreadorCentavos).toBe(46_000_00);
  });
  it("si la plataforma absorbe al proveedor, el creador no lo paga", () => {
    const r = calcularComision({ brutoCentavos: 100_00, comisionPlanBps: 1500, comisionProveedorCentavos: 5_00, proveedorLaAbsorbe: "plataforma" });
    expect(r.netoCreadorCentavos).toBe(85_75);
  });
  it("nunca devuelve neto negativo", () => {
    const r = calcularComision({ brutoCentavos: 1_00, comisionPlanBps: 3000, comisionProveedorCentavos: 5_00 });
    expect(r.netoCreadorCentavos).toBe(0);
  });
  it("rechaza montos no enteros", () => {
    expect(() => calcularComision({ brutoCentavos: 10.5, comisionPlanBps: 0, comisionProveedorCentavos: 0 })).toThrow();
  });
});

import { describe, expect, it } from "vitest";
import { evaluarRetiro, type Retiro } from "./retiros";

const ahora = new Date("2026-12-22T12:00:00Z");
const base = { moneda: "UYU", disponibleCentavos: 500_000, minimoCentavos: 200_000, diasEntreRetiros: 15, retiros: [] as Retiro[], ahora };
const retiro = (r: Partial<Retiro>): Retiro => ({ moneda: "UYU", monto_centavos: 100_000, estado: "solicitada", creado_en: "2026-11-01T12:00:00Z", ...r });

describe("evaluarRetiro", () => {
  it("permite retirar cuando hay saldo y no hubo retiros", () => {
    expect(evaluarRetiro(base)).toEqual({ retirableCentavos: 500_000, comprometidoCentavos: 0, proximoRetiro: null, impedimento: null });
  });
  it("descuenta lo pedido sin pagar; lo pagado y lo rechazado no", () => {
    const r = evaluarRetiro({ ...base, retiros: [retiro({}), retiro({ estado: "aprobada" }), retiro({ estado: "pagada" }), retiro({ estado: "rechazada" }), retiro({ moneda: "USD" })] });
    expect(r.comprometidoCentavos).toBe(200_000);
    expect(r.retirableCentavos).toBe(300_000);
  });
  it("respeta el mínimo", () => {
    expect(evaluarRetiro({ ...base, disponibleCentavos: 199_999 }).impedimento).toBe("minimo");
    expect(evaluarRetiro({ ...base, disponibleCentavos: 200_000 }).impedimento).toBeNull();
  });
  it("respeta la frecuencia del plan, sin contar rechazados", () => {
    const r = evaluarRetiro({ ...base, retiros: [retiro({ estado: "pagada", creado_en: "2026-12-10T12:00:00Z" })] });
    expect(r.impedimento).toBe("frecuencia");
    expect(r.proximoRetiro?.toISOString()).toBe("2026-12-25T12:00:00.000Z");
    expect(evaluarRetiro({ ...base, retiros: [retiro({ estado: "rechazada", creado_en: "2026-12-21T12:00:00Z" })] }).impedimento).toBeNull();
  });
  it("un reembolso posterior al pago deja deuda", () => {
    expect(evaluarRetiro({ ...base, disponibleCentavos: -50_000 })).toMatchObject({ retirableCentavos: -50_000, impedimento: "deuda" });
  });
});

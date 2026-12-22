import { describe, expect, it } from "vitest";
import { faltaGarantia, modulosEnGarantia } from "./garantia";

const base = { compra: "2026-12-22T15:00:00Z", pedido: "2026-12-25T15:00:00Z", hechos: 1, total: 8, modalidad: "online" as const, devueltaAntes: false };

describe("garantía de 7 días", () => {
  it("redondea a favor de quien compra, sin llegar al curso entero", () => {
    expect([0, 1, 2, 5, 8, 10, 11].map(modulosEnGarantia)).toEqual([0, 0, 1, 1, 2, 2, 3]);
  });
  it("entra hasta el último minuto del séptimo día", () => {
    expect(faltaGarantia(base)).toBeNull();
    expect(faltaGarantia({ ...base, pedido: "2026-12-29T15:00:00Z" })).toBeNull();
    expect(faltaGarantia({ ...base, pedido: "2026-12-29T15:00:01Z" })).toBe("vencida");
  });
  it("no entra si avanzó más, si es presencial o si ya se usó en ese curso", () => {
    expect(faltaGarantia({ ...base, hechos: 2 })).toBeNull();
    expect(faltaGarantia({ ...base, hechos: 3 })).toBe("avanzo");
    expect(faltaGarantia({ ...base, modalidad: "mixta" })).toBe("presencial");
    expect(faltaGarantia({ ...base, devueltaAntes: true })).toBe("repetida");
  });
});

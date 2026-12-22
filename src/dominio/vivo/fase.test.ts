import { describe, expect, it } from "vitest";
import { faseVivo, type SesionVivo } from "./fase";

const inicio = Date.parse("2026-12-22T18:00:00Z");
const min = (n: number) => inicio + n * 60_000;
const s = (x: Partial<SesionVivo> = {}): SesionVivo => ({ estado: "en_curso", proveedor: "directo", inicia_en: new Date(inicio).toISOString(), duracion_min: 60, grabar: true, ...x });

describe("faseVivo", () => {
  it("sigue en vivo hasta el cierre", () => {
    expect(faseVivo(s(), null, min(59))).toBe("en_vivo");
    expect(faseVivo(s({ proveedor: "daily" }), null, min(100))).toBe("en_vivo");
    expect(faseVivo(s({ proveedor: "daily", estado: "programada" }), null, min(-30))).toBe("programado");
  });
  it("cierra por tiempo aunque nadie haya finalizado", () => {
    expect(faseVivo(s({ grabar: false }), null, min(60))).toBe("sin_replay");
    expect(faseVivo(s({ proveedor: "daily", estado: "programada", grabar: false }), null, min(120))).toBe("sin_replay");
  });
  it("prepara el replay y después lo muestra", () => {
    const f = s({ estado: "finalizada" });
    expect(faseVivo(f, "subiendo", min(20))).toBe("procesando");
    expect(faseVivo(f, "procesando", min(20))).toBe("procesando");
    expect(faseVivo(f, "listo", min(20))).toBe("replay");
    expect(faseVivo(f, "listo", min(60 * 24 * 90))).toBe("replay");
  });
  it("no promete un replay que falló, que no se grabó o que nunca llegó", () => {
    expect(faseVivo(s({ estado: "finalizada" }), "error", min(20))).toBe("sin_replay");
    expect(faseVivo(s({ estado: "finalizada", grabar: false }), null, min(20))).toBe("sin_replay");
    expect(faseVivo(s({ estado: "finalizada" }), "subiendo", min(60 * 8))).toBe("sin_replay");
  });
});

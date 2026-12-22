import { describe, expect, it } from "vitest";
import { agruparDenuncias, leerPermiso, ultimoDiaArrepentimiento } from "./cuidado";

const fila = (id: string, elemento: string, motivo: string, creado: string) => ({ id, tipo: "trabajo", elemento, motivo, detalle: null, creado });

describe("denuncias", () => {
  it("junta lo mismo y pone primero lo más delicado", () => {
    const g = agruparDenuncias([fila("1", "x", "otro", "2026-01-01"), fila("2", "y", "engano", "2026-01-02"), fila("3", "y", "menor", "2026-01-03")]);
    expect(g.map((x) => x.principal.id)).toEqual(["3", "1"]);
    expect(g[0].todas).toHaveLength(2);
    expect(g[0].motivos[0]).toBe("Aparece un menor y no debería");
  });
  it("muestra los motivos viejos tal cual", () => {
    expect(agruparDenuncias([fila("1", "x", "Spam o fraude", "2026-01-01")])[0].motivos).toEqual(["Spam o fraude"]);
  });
});

describe("permiso de imagen", () => {
  it("pide confirmar cuando aparece otra persona", () => {
    expect(leerPermiso("adulto", false).error).toBeTruthy();
    expect(leerPermiso("menor", false).error).toBeTruthy();
    expect(leerPermiso("menor", true).valor).toBe("menor");
    expect(leerPermiso("yo", false).valor).toBe("yo");
    expect(leerPermiso(null, true).error).toBeTruthy();
  });
});

describe("plazo de arrepentimiento", () => {
  it("cuenta 10 días corridos hasta el final del último", () => {
    expect(ultimoDiaArrepentimiento("2026-12-22T15:00:00Z").toISOString()).toBe("2027-01-02T02:59:59.999Z");
  });
  it("usa el día de Montevideo", () => {
    expect(ultimoDiaArrepentimiento("2026-12-23T01:00:00Z").toISOString()).toBe("2027-01-02T02:59:59.999Z");
  });
});

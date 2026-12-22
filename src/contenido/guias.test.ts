import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buscarGuia, GUIAS, guiasRelacionadas, minutosLectura } from "./guias";

describe("guías", () => {
  it("cada una tiene una dirección única y válida", () => {
    expect(new Set(GUIAS.map((g) => g.slug)).size).toBe(GUIAS.length);
    for (const g of GUIAS) expect(g.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
  it("la descripción entra entera en Google", () => {
    for (const g of GUIAS) expect(g.descripcion.length, g.slug).toBeLessThanOrEqual(160);
  });
  it("la foto existe y las tablas son parejas", () => {
    for (const g of GUIAS) {
      expect(fs.existsSync(path.join("public", g.imagen)), g.imagen).toBe(true);
      for (const s of g.secciones) for (const f of s.tabla?.filas ?? []) expect(f.length, s.titulo).toBe(s.tabla!.columnas.length);
    }
  });
  it("sugiere primero las del mismo rubro y nunca la misma", () => {
    const g = buscarGuia("como-hacer-un-fade")!;
    const otras = guiasRelacionadas(g);
    expect(otras).toHaveLength(3);
    expect(otras[0].rubro).toBe("barberia");
    expect(otras).not.toContain(g);
    expect(minutosLectura(g)).toBeGreaterThan(1);
  });
});

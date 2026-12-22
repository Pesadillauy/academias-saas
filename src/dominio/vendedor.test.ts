import { describe, expect, it } from "vitest";
import { normalizarVendedor } from "./vendedor";

const datos = { razon: " Ana  Pérez ", identificacion: "219999990012", domicilio: "18 de Julio 1234, Montevideo", correo: "ana@ejemplo.com" };

describe("datos de quien vende", () => {
  it("limpia los espacios y descarta lo que sobra", () => {
    expect(normalizarVendedor({ ...datos, otro: "x" })).toEqual({ ...datos, razon: "Ana Pérez" });
  });
  it("no muestra datos incompletos ni un correo inválido", () => {
    for (const mal of [null, {}, { ...datos, domicilio: "" }, { ...datos, correo: "ana" }, { ...datos, correo: 'a"@x.com' }]) expect(normalizarVendedor(mal)).toBeNull();
  });
});

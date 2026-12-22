import { expect, it } from "vitest";
import { agruparAvisos, quienes, type Aviso } from "./actividad";

const aviso = (id: string, nombre: string, extra: Partial<Aviso> = {}): Aviso => ({ id, nombre, tipo: "gusta", actor: id, foto: null, trabajo: "t1", texto: null, creado: "2026-12-22T00:00:00Z", leido: true, ...extra });

it("junta los me gusta de un mismo trabajo y deja el resto suelto", () => {
  const g = agruparAvisos([aviso("1", "Ana"), aviso("2", "Beto", { leido: false }), aviso("3", "Caro"), aviso("4", "Ana", { trabajo: "t2" }), aviso("5", "Dani", { tipo: "comentario" }), aviso("6", "Dani", { tipo: "comentario" })]);
  expect(g.map(quienes)).toEqual(["Ana, Beto y 1 más", "Ana", "Dani", "Dani"]);
  expect(g[0].leido).toBe(false);
});
it("nombra a las dos personas cuando son dos", () => {
  expect(quienes(agruparAvisos([aviso("1", "Ana"), aviso("2", "Beto")])[0])).toBe("Ana y Beto");
});

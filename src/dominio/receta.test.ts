import { describe, expect, it } from "vitest";
import { duracion, guiaReceta, leerReceta, MAX_PRODUCTOS, normalizarReceta, recetaVacia, resumenReceta } from "./receta";

const ID = "00000000-0000-0000-0000-00000000000a";

describe("receta", () => {
  it("guarda el enlace a la tienda solo si es válido", () => {
    const r = normalizarReceta({ productos: [{ nombre: "Cera", producto_id: ID }, { nombre: "Gel", producto_id: "../admin" }] })!;
    expect(r.productos).toEqual([{ nombre: "Cera", producto_id: ID }, { nombre: "Gel" }]);
  });
  it("una receta sin completar no se guarda", () => {
    expect(normalizarReceta(recetaVacia())).toBeNull();
    for (const v of [null, 3, "x", [], { productos: "x", datos: [null], pasos: [1], minutos: "abc" }]) expect(normalizarReceta(v)).toBeNull();
  });
  it("limpia y descarta los renglones vacíos", () => {
    expect(normalizarReceta({
      productos: [{ nombre: " Tintura 7.1 ", cantidad: "60 g", marca: " ", otro: 1 }, { nombre: "", cantidad: "3" }],
      datos: [{ nombre: "Oxidante", valor: "20 vol" }, { nombre: "Peine", valor: "" }], pasos: ["Aplicar", " "], minutos: "45", nota: "",
    })).toEqual({ productos: [{ nombre: "Tintura 7.1", cantidad: "60 g" }], datos: [{ nombre: "Oxidante", valor: "20 vol" }], pasos: ["Aplicar"], minutos: 45 });
  });
  it("respeta los topes", () => {
    const r = normalizarReceta({ productos: Array(40).fill({ nombre: "a".repeat(500) }), minutos: 99999 })!;
    expect(r.productos).toHaveLength(MAX_PRODUCTOS);
    expect(r.productos[0].nombre).toHaveLength(80);
    expect(r.minutos).toBeUndefined();
  });
  it("la receta más larga entra en la base", () => {
    const t = "a".repeat(999), r = normalizarReceta({ productos: Array(50).fill({ nombre: t, marca: t, cantidad: t, producto_id: ID }), datos: Array(50).fill({ nombre: t, valor: t }), pasos: Array(50).fill(t), minutos: 1440, nota: t });
    expect(JSON.stringify(r, null, 1).length).toBeLessThan(13500);
  });
  it("lee el formulario sin lanzar", () => {
    expect(leerReceta("{")).toBeNull();
    expect(leerReceta('{"minutos":30}')).toEqual({ productos: [], datos: [], pasos: [], minutos: 30 });
  });
  it("un rubro sin guía igual tiene sugerencias", () => {
    expect(guiaReceta(null).datos.length).toBeGreaterThan(0);
    expect(guiaReceta({ datos: [{ nombre: "Forma", ejemplo: "Almendra" }] }).datos).toEqual([{ nombre: "Forma", ejemplo: "Almendra" }]);
  });
  it("resume", () => {
    expect(duracion(80)).toBe("1 h 20 min");
    expect(duracion(60)).toBe("1 h");
    expect(resumenReceta({ productos: [{ nombre: "a" }], datos: [], pasos: ["b", "c"], minutos: 5 })).toBe("1 producto · 2 pasos · 5 min");
  });
});

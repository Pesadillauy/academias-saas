import { describe, expect, it } from "vitest";
import { coloresDeLogo, contraste, estiloDeRubro, normalizarEstilo, paletaDe, SECCIONES_ACADEMIA, seccionesVisibles, TEXTO_PERFIL } from "./estilo";

const pasos = [0, 51, 102, 153, 204, 255];
const hex = (...c: number[]) => "#" + c.map((x) => x.toString(16).padStart(2, "0")).join("");
const todos = pasos.flatMap((r) => pasos.flatMap((g) => pasos.map((b) => hex(r, g, b))));

describe("paletaDe", () => {
  it("mantiene legible cualquier color elegido, en los dos fondos", () => {
    for (const primario of todos) for (const fondo of ["carbon", "tono"] as const) {
      const p = paletaDe({ primario, secundario: primario, fondo })!;
      for (const base of [p.fondo, p.tarjeta]) {
        expect(contraste(TEXTO_PERFIL, base)).toBeGreaterThanOrEqual(7);
        expect(contraste(p.suave, base)).toBeGreaterThanOrEqual(4.5);
        expect(contraste(p.detalle, base)).toBeGreaterThanOrEqual(4.5);
        expect(contraste(p.boton, base)).toBeGreaterThanOrEqual(3);
      }
      expect(contraste(p.sobreBoton, p.boton)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(p.sobreAcento, p.acento)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(p.sobreBanda, p.banda)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("no cambia un color que ya se distingue", () => expect(paletaDe({ primario: "#d4af37" })!.boton).toBe("#d4af37"));
  it("sin color propio no hay paleta", () => expect(paletaDe({})).toBeNull());
});

describe("normalizarEstilo", () => {
  it("descarta valores inválidos o peligrosos", () => {
    expect(normalizarEstilo({ primario: "red;}", acento: "#ABCDEF", letra: "constructor", fondo: "#ffffff", secciones: ["cursos", "cursos", 3, "<b>"], extra: 1 })).toEqual({ acento: "#abcdef", secciones: ["cursos"] });
    for (const v of [null, "x", 3, []]) expect(normalizarEstilo(v)).toEqual({});
  });
  it("sigue leyendo los temas guardados antes", () =>
    expect(normalizarEstilo({ primario: "#111827", secundario: "#d97706", acento: "#059669" })).toEqual({ primario: "#111827", secundario: "#d97706", acento: "#059669" }));
});

describe("secciones y rubros", () => {
  it("respeta el orden elegido e ignora las desconocidas", () => expect(seccionesVisibles({ secciones: ["contacto", "otra", "cursos"] }, SECCIONES_ACADEMIA)).toEqual(["contacto", "cursos"]));
  it("sin ninguna válida muestra todas", () => expect(seccionesVisibles({ secciones: [] }, SECCIONES_ACADEMIA)).toHaveLength(4));
  it("un rubro sin estilo parte de su color", () => {
    expect(estiloDeRubro({ color: "#DB2777" })).toEqual({ primario: "#db2777" });
    expect(estiloDeRubro({ color: "#DB2777", estilo: { primario: "#ffffff", letra: "cartel" } })).toEqual({ primario: "#ffffff", letra: "cartel" });
  });
});

describe("coloresDeLogo", () => {
  const img = (...p: [number, number[]][]) => p.flatMap(([n, c]) => Array.from({ length: n }, () => c).flat());
  it("elige el color vivo aunque el fondo blanco ocupe más", () => {
    const r = coloresDeLogo(img([800, [255, 255, 255, 255]], [150, [200, 30, 40, 255]], [50, [20, 80, 200, 255]]))!;
    expect(r).toEqual({ primario: "#c81e28", secundario: "#1450c8", oscuro: false });
  });
  it("detecta un logo negro transparente", () => expect(coloresDeLogo(img([500, [0, 0, 0, 0]], [500, [10, 10, 10, 255]]))).toMatchObject({ oscuro: true }));
  it("imagen vacía", () => expect(coloresDeLogo(img([10, [0, 0, 0, 0]]))).toBeNull());
});

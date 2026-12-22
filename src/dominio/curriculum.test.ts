import { describe, expect, it } from "vitest";
import { leerCurriculum, MAX_EXPERIENCIAS, nombreArchivo, normalizarCurriculum, SECCIONES_CV, soloLatino } from "./curriculum";

const formulario = (pares: [string, string][]) => { const f = new FormData(); pares.forEach(([k, v]) => f.append(k, v)); return f; };

describe("currículum", () => {
  it("aguanta cualquier cosa guardada", () => {
    for (const v of [null, 3, [], { experiencia: [null, 1, { lugar: "sin puesto" }], trabajos: "x", ocultas: ["toString", "foto"] }]) {
      const d = normalizarCurriculum(v);
      expect(d.experiencia).toEqual([]);
      expect(d.trabajos).toEqual([]);
    }
    expect(normalizarCurriculum({ ocultas: ["toString", "foto"] }).ocultas).toEqual(["foto"]);
    expect(normalizarCurriculum({ correo: "javascript:alert(1)", telefono: "abc" })).toMatchObject({ correo: undefined, telefono: undefined });
    expect(normalizarCurriculum({ experiencia: Array.from({ length: 9 }, () => ({ puesto: "Barbero" })) }).experiencia).toHaveLength(MAX_EXPERIENCIAS);
  });
  it("guarda como oculto lo que no se marcó", () => {
    const r = leerCurriculum(formulario([["mostrar", "foto"], ["mostrar", "certificados"], ["certificado_propio", "AAAA1"], ["certificado_propio", "BBBB2"], ["certificado", "AAAA1"]]));
    expect(r).toMatchObject({ datos: { ocultas: Object.keys(SECCIONES_CV).filter((s) => s !== "foto" && s !== "certificados"), certificadosOcultos: ["BBBB2"] } });
  });
  it("junta cada experiencia con sus datos y saltea las vacías", () => {
    const r = leerCurriculum(formulario([["exp_puesto", ""], ["exp_lugar", ""], ["exp_periodo", ""], ["exp_detalle", ""], ["exp_puesto", "Colorista"], ["exp_lugar", "Salón Sur"], ["exp_periodo", "2024 a hoy"], ["exp_detalle", ""]]));
    expect(r).toMatchObject({ datos: { experiencia: [{ puesto: "Colorista", lugar: "Salón Sur", periodo: "2024 a hoy" }] } });
  });
  it("avisa qué corregir", () => {
    expect(leerCurriculum(formulario([["telefono", "llamame"]]))).toHaveProperty("error");
    expect(leerCurriculum(formulario([["correo", "sin-arroba"]]))).toHaveProperty("error");
    expect(leerCurriculum(formulario([["exp_puesto", ""], ["exp_lugar", "Salón"]]))).toHaveProperty("error");
    expect(leerCurriculum(formulario([["telefono", "+598 99 123 456"], ["correo", "a@b.uy"]]))).toHaveProperty("datos");
  });
  it("prepara el PDF", () => {
    expect(soloLatino("Degradé 🔥 en 40’ · ñandú")).toBe("Degradé en 40’ · ñandú");
    expect(nombreArchivo("Ana Pérez ✂️")).toBe("curriculum-ana-perez.pdf");
    expect(nombreArchivo("美")).toBe("curriculum-pulsolook.pdf");
  });
});

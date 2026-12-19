import { describe, expect, it } from "vitest";
import { avanceModulo, corregirQuiz, estadoModulos, estadoRequisito } from "./motor";
import type { ModuloMeritos, ProgresoAlumno, Requisito } from "./tipos";

const req = (id: string, moduloId: string, tipo: Requisito["tipo"] = "quiz", config: Requisito["config"] = {}): Requisito => ({
  id, moduloId, tipo, titulo: id, obligatorio: true, puntos: 10, config,
});
const modulos: ModuloMeritos[] = [
  { id: "m1", orden: 1, esVistaPrevia: true, requisitos: [req("r1", "m1")] },
  { id: "m2", orden: 2, esVistaPrevia: false, requisitos: [req("r2", "m2", "entrega_multimedia"), req("r3", "m2", "asistencia_vivo")] },
  { id: "m3", orden: 3, esVistaPrevia: false, requisitos: [] },
];
const vacio = (): ProgresoAlumno => ({ requisitosCumplidos: new Set(), modulosCompletados: new Set(), entregas: new Map(), intentosQuiz: new Map() });
const ctx = { tieneAcceso: true, esStaff: false, desbloqueoSecuencial: true };

describe("estadoModulos", () => {
  it("sin acceso: solo vista previa", () => {
    const e = estadoModulos(modulos, vacio(), { ...ctx, tieneAcceso: false });
    expect([...e.values()]).toEqual(["vista_previa", "bloqueado", "bloqueado"]);
  });
  it("secuencial: solo el primero disponible", () => {
    expect([...estadoModulos(modulos, vacio(), ctx).values()]).toEqual(["disponible", "bloqueado", "bloqueado"]);
  });
  it("completar m1 desbloquea m2", () => {
    const p = vacio(); p.modulosCompletados.add("m1");
    expect([...estadoModulos(modulos, p, ctx).values()]).toEqual(["completado", "disponible", "bloqueado"]);
  });
  it("no secuencial: todo disponible", () => {
    expect([...estadoModulos(modulos, vacio(), { ...ctx, desbloqueoSecuencial: false }).values()]).toEqual(["disponible", "disponible", "disponible"]);
  });
  it("staff ve todo disponible", () => {
    expect([...estadoModulos(modulos, vacio(), { ...ctx, esStaff: true, tieneAcceso: false }).values()]).toEqual(["disponible", "disponible", "disponible"]);
  });
});

describe("estadoRequisito", () => {
  it("entrega en rehacer devuelve feedback", () => {
    const p = vacio(); p.entregas.set("r2", { estado: "rehacer", feedback: "Más prolijo", intento: 1 });
    expect(estadoRequisito(modulos[1].requisitos[0], p)).toEqual({ tipo: "rehacer", feedback: "Más prolijo" });
  });
  it("quiz sin intentos", () => {
    const r = req("q", "m1", "quiz", { intentos_max: 2 });
    const p = vacio(); p.intentosQuiz.set("q", 2);
    expect(estadoRequisito(r, p)).toEqual({ tipo: "sin_intentos" });
  });
});

describe("avance y quiz", () => {
  it("avance parcial", () => {
    const p = vacio(); p.requisitosCumplidos.add("r2");
    expect(avanceModulo(modulos[1], p)).toBe(50);
  });
  it("corrige quiz multiple exacto", () => {
    const r = corregirQuiz([{ id: "a", correctas: ["x", "y"] }, { id: "b", correctas: ["z"] }], { a: ["y", "x"], b: ["w"] }, 50);
    expect(r).toEqual({ puntaje: 50, aprobado: true });
  });
});

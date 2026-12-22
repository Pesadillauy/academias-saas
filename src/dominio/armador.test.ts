import { describe, expect, it } from "vitest";
import { conLaminas, esquemaClase, esquemaPlan, guionClase, laminasClase, modulosDelPlan, pendientesCurso, preguntasClase, renglones, textoClase } from "./armador";

const clase = esquemaClase.parse({
  titulo: "Fade bajo", objetivo: "Unir los laterales sin líneas.", materiales: ["Máquina", "Peine"], errores: ["Subir demasiado con la medida más corta"], practica: "Subí una foto de cada lado.",
  pasos: ["Marcar la primera línea", "Abrir la palanca", "Pasar la guía 1", "Terminar con tijera"].map((texto) => ({ texto })),
});

describe("renglones", () => {
  it("saca viñetas, números, vacíos y repetidos", () => {
    expect(renglones("1. Lavar\n2) Secar\n\n- Peinar\n• lavar.\n", 12)).toEqual(["Lavar", "Secar", "Peinar"]);
  });
  it("no se come medidas que empiezan con número", () => {
    expect(renglones("1.5 mm en la nuca\n3 gotas de aceite\n20 volúmenes", 12)).toEqual(["1.5 mm en la nuca", "3 gotas de aceite", "20 volúmenes"]);
  });
  it("respeta el máximo", () => expect(renglones("a\nb\nc", 2)).toEqual(["a", "b"]));
});

describe("material de una clase", () => {
  it("el texto numera los pasos y saltea lo vacío", () => {
    expect(textoClase(clase)).toContain("Paso a paso\n1. Marcar la primera línea\n2. Abrir la palanca");
    expect(textoClase({ ...clase, errores: [], materiales: [] })).not.toMatch(/Errores|necesitás/);
  });
  it("el guion tiene una toma por paso más apertura, mesa, errores y cierre", () => {
    const g = guionClase(clase, 2);
    expect(g).toHaveLength(8);
    expect(g[0].decir).toContain("clase 2: Fade bajo");
    expect(g.at(-1)!.decir).toContain("Subí una foto");
  });
  it("las preguntas salen de sus pasos y la correcta es la correcta", () => {
    const [primera, orden, error] = preguntasClase(clase);
    expect(primera.opciones[primera.correcta]).toBe("Marcar la primera línea");
    expect(orden.enunciado).toContain("Abrir la palanca");
    expect(orden.opciones[orden.correcta]).toBe("Pasar la guía 1");
    expect(orden.opciones).not.toContain("Abrir la palanca");
    expect(error.opciones[error.correcta]).toBe(clase.errores[0]);
  });
  it("con pocos pasos no fuerza preguntas", () => {
    expect(preguntasClase({ pasos: [{ texto: "Uno" }], errores: ["Otro"] })).toEqual([]);
    expect(preguntasClase({ pasos: [{ texto: "Uno" }, { texto: "Dos" }], errores: [] })).toEqual([]);
  });
  it("funciona con cualquier cantidad de pasos", () => {
    for (let n = 1; n <= 12; n++)
      for (const p of preguntasClase({ pasos: Array.from({ length: n }, (_, i) => ({ texto: `Paso ${i}` })), errores: ["Error"] })) expect(new Set(p.opciones).size).toBe(p.opciones.length);
  });
  it("parte las láminas y sigue la numeración", () => {
    const l = laminasClase({ ...clase, pasos: Array.from({ length: 7 }, (_, i) => ({ texto: `Paso ${i + 1}` })) });
    expect(l.map((x) => [x.tipo, x.desde, x.items.length])).toEqual([["pasos", 1, 5], ["pasos", 6, 2], ["errores", 1, 1]]);
  });
  it("rehacer láminas no borra otros recursos", () => {
    const otro = { titulo: "PDF", url: "https://x.uy/a.pdf" };
    expect(conLaminas([{ titulo: "Vieja", url: "https://x.uy/v", tipo: "lamina" }, otro], [])).toEqual([otro]);
    expect(conLaminas(null, [])).toEqual([]);
  });
});

describe("plan", () => {
  const plan = { titulo: "Fades", rubro_id: "8f7c1c52-3f0f-4c58-9f43-0d4c1f1f7a10", nivel: "inicial", precio: 2500, moneda: "UYU", modalidad: "online", clases: [{ ...clase, preguntas: preguntasClase(clase) }] };
  it("arma los módulos con sus claves", () => {
    const [m] = modulosDelPlan(esquemaPlan.parse(plan));
    expect(m.preguntas[0]).toMatchObject({ correctas: ["b"], opciones: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }] });
    expect(m.clase).not.toHaveProperty("preguntas");
  });
  it("rechaza respuestas repetidas y fotos que no son un enlace", () => {
    expect(esquemaPlan.safeParse({ ...plan, clases: [{ ...clase, preguntas: [{ enunciado: "¿Cuál?", opciones: ["Sí", "sí."], correcta: 0 }] }] }).success).toBe(false);
    expect(esquemaClase.safeParse({ ...clase, pasos: [{ texto: "x", foto: "javascript:alert(1)" }] }).success).toBe(false);
  });
  it("cuenta los videos que faltan", () => {
    const p = pendientesCurso({ portada: false, ficha: true, clases: [{ video: true }, { video: false }] });
    expect(p.filter((x) => !x.listo).map((x) => x.id)).toEqual(["videos", "portada"]);
  });
});

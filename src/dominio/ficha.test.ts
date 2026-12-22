import { describe, expect, it } from "vitest";
import { enlaceConsulta, leerFicha, normalizarFicha, proximoInicio } from "./ficha";

describe("ficha de curso", () => {
  it("sin datos es online y vacía", () => {
    for (const v of [null, undefined, "x", [], {}]) expect(normalizarFicha(v)).toEqual({ modalidad: "online", para_quien: [], logros: [], materiales: [], preguntas: [] });
  });
  it("descarta lo inválido y recorta", () => {
    const f = normalizarFicha({ modalidad: "toString", inicio: "2027-02-31", logros: ["a", " a ", 3, "", "x".repeat(300)], preguntas: [null, { pregunta: "¿Sí?" }, { pregunta: "¿Hay?", respuesta: "Sí" }] });
    expect(f.modalidad).toBe("online");
    expect(f.inicio).toBeUndefined();
    expect(f.logros).toEqual(["a", "x".repeat(200)]);
    expect(f.preguntas).toEqual([{ pregunta: "¿Hay?", respuesta: "Sí" }]);
  });
  it("lee el formulario y empareja preguntas con respuestas", () => {
    const fd = new FormData();
    fd.set("modalidad", "presencial"); fd.set("lugar", "Pocitos"); fd.set("logros", "Uno\r\n\r\nDos");
    fd.append("pregunta", ""); fd.append("respuesta", "huérfana"); fd.append("pregunta", "¿Traigo modelo?"); fd.append("respuesta", "No hace falta");
    expect(leerFicha(fd)).toMatchObject({ modalidad: "presencial", lugar: "Pocitos", logros: ["Uno", "Dos"], preguntas: [{ pregunta: "¿Traigo modelo?", respuesta: "No hace falta" }] });
  });
  it("un curso online no muestra lugar", () => expect(normalizarFicha({ modalidad: "online", lugar: "Pocitos" }).lugar).toBeUndefined());
  it("muestra el inicio hasta el mismo día", () => {
    const f = normalizarFicha({ inicio: "2027-01-26" });
    expect(proximoInicio(f, "2027-01-26")).toContain("26 de enero");
    expect(proximoInicio(f, "2027-01-27")).toBeNull();
  });
  it("arma la consulta solo si hay número", () => {
    expect(enlaceConsulta(undefined, "Fade")).toBeNull();
    expect(enlaceConsulta("59899123456", "Fade & barba")).toContain("Fade%20%26%20barba");
  });
});

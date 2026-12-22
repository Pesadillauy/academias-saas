import { describe, expect, it } from "vitest";
import { condiciones, cuandoEs, leerFormulario, porCercania, tieneContacto } from "./oportunidades";

const rubro_id = "3f2b8c1e-5a4d-4c6b-9e7f-1a2b3c4d5e6f";
const modelo = { rubro_id, titulo: "Modelo para fade", detalle: "Práctica con docente", pais: "UY", ciudad: "Montevideo", lugar: "academia", cupos: "2", con_docente: "on" };

describe("tieneContacto", () => {
  it.each(["Llamame al 099 123 456", "+598 99123456", "ana@correo.com", "mirá www.salon.com", "https://wa.me/1"])("detecta %s", (t) => expect(tieneContacto(t)).toBe(true));
  it.each(["El 20/12/2026 a las 15:30", "20-12-2026", "Entre 15000 y 20000 pesos", "15000 - 20000", "De 10 a 19, 3 lugares"])("deja pasar %s", (t) => expect(tieneContacto(t)).toBe(false));
});

describe("leerFormulario", () => {
  it("una búsqueda de modelo sin monto es gratis", () => {
    expect(leerFormulario("modelo", modelo)).toEqual({ fila: expect.objectContaining({ monto_centavos: 0, moneda: "UYU", cupos: 2, con_docente: true, fecha: null }) });
  });
  it("un trabajo sin monto queda a convenir", () => {
    const r = leerFormulario("empleo", { ...modelo, negocio: "Fade Lab", jornada: "parcial", periodo: "mes", monto: "" });
    expect(r).toEqual({ fila: expect.objectContaining({ monto_centavos: null, moneda: null, periodo: null, sin_experiencia: false }) });
    expect(r).not.toHaveProperty("fila.cupos");
  });
  it("explica qué falta", () => {
    expect(leerFormulario("modelo", { ...modelo, lugar: undefined })).toEqual({ error: "Elegí dónde se hace." });
    expect(leerFormulario("modelo", { ...modelo, monto: "abc" })).toEqual({ error: "Revisá el monto." });
    expect(leerFormulario("sillon", { ...modelo, periodo: "mes" })).toEqual({ error: "Escribí el nombre del lugar." });
    expect(leerFormulario("modelo", { ...modelo, detalle: "Escribime al 099 123 456" })).toHaveProperty("error", expect.stringContaining("teléfonos"));
  });
});

it("condiciones", () => {
  expect(condiciones({ tipo: "modelo", monto_centavos: 0, moneda: "UYU", periodo: null })).toMatch(/^Gratis/);
  expect(condiciones({ tipo: "sillon", monto_centavos: 1500000, moneda: "UYU", periodo: "mes" })).toMatch(/15\.000 por mes$/);
  expect(condiciones({ tipo: "empleo", monto_centavos: null, moneda: null, periodo: null })).toBe("A convenir");
});

it("la fecha no se corre de día", () => expect(cuandoEs({ fecha: "2026-12-24", horario: "15 h" })).toMatch(/24 de diciembre · 15 h$/));

it("ordena por ciudad y país sin perder la fecha", () => {
  const l = [["1", "Lima", "PE"], ["2", "Salto", "UY"], ["3", "Paysandú", "UY"], ["4", "Rivera", "UY"]].map(([id, ciudad, pais]) => ({ id, ciudad, pais }));
  expect(porCercania(l, { ciudad: "paysandu", pais: "UY" }).map((o) => o.id)).toEqual(["3", "2", "4", "1"]);
  expect(porCercania(l, {}).map((o) => o.id)).toEqual(["1", "2", "3", "4"]);
});

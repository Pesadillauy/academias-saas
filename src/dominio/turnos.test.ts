import { describe, expect, it } from "vitest";
import { duracion, horaDe, leerAgenda, leerPrecio, nombreDia, porDia } from "./turnos";

function form(datos: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(datos)) for (const x of [v].flat()) fd.append(k, x);
  return fd;
}
const base = { activa: "on", moneda: "UYU", zona: "America/Montevideo", servicio_id: "", servicio_nombre: "Corte", servicio_duracion: "30", servicio_precio: "850", desde_1: ["15:00", "10:00"], hasta_1: ["19:00", "14:00"] };

describe("leerPrecio", () => {
  it.each([["850", 85000], ["1.250", 125000], ["850,50", 85050], ["850.5", 85050], ["$ 1.250,90", 125090], ["", null]])("%s", (t, n) => expect(leerPrecio(t)).toBe(n));
  it.each(["gratis", "-5", "0", "1,2,3", "1.25.0"])("rechaza %s", (t) => expect(leerPrecio(t)).toBeUndefined());
});

describe("leerAgenda", () => {
  it("ordena los horarios y completa lo que falta", () => {
    const a = leerAgenda(form(base));
    expect(a).toMatchObject({ activa: true, confirma_sola: true, puestos: 1, paso_min: 30, horarios: [{ dia: 1, desde: "10:00", hasta: "14:00" }, { dia: 1, desde: "15:00", hasta: "19:00" }], servicios: [{ nombre: "Corte", precio_centavos: 85000 }] });
    expect("servicios" in a && "id" in a.servicios[0]).toBe(false);
  });
  it("sin recibir turnos se pueden guardar solo los horarios", () => {
    expect(leerAgenda(form({ desde_2: "10:00", hasta_2: "12:00" }))).toMatchObject({ activa: false, servicios: [], horarios: [{ dia: 2 }] });
  });
  it.each([
    [{ servicio_nombre: "", servicio_precio: "" }, "al menos un servicio"],
    [{ desde_1: [], hasta_1: [] }, "al menos un día"],
    [{ desde_1: "19:00", hasta_1: "10:00" }, "lunes"],
    [{ desde_1: ["10:00", "13:00"], hasta_1: ["14:00", "19:00"] }, "se pisan"],
    [{ servicio_precio: "caro" }, "precio de Corte"],
    [{ cerrado_desde: "2027-02-30", cerrado_hasta: "" }, "no atendés"],
    [{ cerrado_desde: "2027-01-10", cerrado_hasta: "2027-01-01" }, "no atendés"],
  ])("avisa qué falta %#", (cambio, mensaje) => expect(leerAgenda(form({ ...base, ...cambio }))).toEqual({ error: expect.stringContaining(mensaje) }));
  it("un solo día cerrado no necesita fecha de fin", () => {
    expect(leerAgenda(form({ ...base, cerrado_desde: "2027-01-01", cerrado_hasta: "" }))).toMatchObject({ cerrados: [{ desde: "2027-01-01", hasta: "2027-01-01" }] });
  });
});

it("muestra la hora de quien atiende y agrupa por su día", () => {
  const t = ["2026-12-24T01:30:00Z", "2026-12-23T13:00:00Z", "2026-12-24T13:00:00Z"];
  expect(horaDe(t[0], "America/Montevideo")).toBe("22:30");
  expect(porDia(t, (x) => x, () => "America/Montevideo").map(([d, l]) => [d, l.length])).toEqual([["2026-12-23", 2], ["2026-12-24", 1]]);
  expect(nombreDia("2026-12-23")).toContain("23 de diciembre");
  expect([duracion(45), duracion(60), duracion(90)]).toEqual(["45 min", "1 h", "1 h 30 min"]);
});

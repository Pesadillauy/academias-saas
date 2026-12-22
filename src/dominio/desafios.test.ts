import { describe, expect, it } from "vitest";
import { elegirDesafio, faltan, faseDesafio, fechasDe, plazos, semanaSugerida } from "./desafios";

const f = { empieza: "2027-01-04", envios: "2027-01-08", termina: "2027-01-10" };
const d = { ...(plazos(f) as { empieza_en: string; cierra_envios_en: string; termina_en: string }), estado: "programado" as const };
const en = (x: string) => faseDesafio(d, Date.parse(x));

describe("desafíos", () => {
  it("cuenta días completos de Montevideo", () => {
    expect(en("2027-01-04T02:59:00Z")).toBe("proximo");
    expect(en("2027-01-04T03:00:00Z")).toBe("abierto");
    expect(en("2027-01-09T02:59:00Z")).toBe("abierto");
    expect(en("2027-01-09T03:00:00Z")).toBe("votacion");
    expect(en("2027-01-11T03:00:00Z")).toBe("recuento");
    expect(faseDesafio({ ...d, estado: "finalizado" }, 0)).toBe("finalizado");
    expect(fechasDe(d)).toEqual(f);
  });
  it("rechaza fechas al revés o vacías", () => {
    expect(plazos({ ...f, envios: "2027-01-03" })).toHaveProperty("error");
    expect(plazos({ ...f, termina: "2027-01-07" })).toHaveProperty("error");
    expect(plazos({ ...f, empieza: "" })).toHaveProperty("error");
    expect(plazos({ empieza: f.empieza, envios: f.empieza, termina: f.empieza })).not.toHaveProperty("error");
  });
  it("sugiere la semana libre que sigue", () => {
    const martes = Date.parse("2026-12-22T12:00:00Z");
    expect(semanaSugerida(martes, [])).toEqual({ empieza: "2026-12-28", envios: "2027-01-01", termina: "2027-01-03" });
    expect(semanaSugerida(martes, [d.termina_en])).toEqual({ empieza: "2027-01-11", envios: "2027-01-15", termina: "2027-01-17" });
  });
  it("dice cuánto falta", () => {
    expect(faltan("2027-01-10T00:00:00Z", Date.parse("2027-01-07T00:00:00Z"))).toBe("Quedan 3 días");
    expect(faltan("2027-01-10T00:00:00Z", Date.parse("2027-01-09T00:00:00Z"))).toBe("Quedan 24 horas");
    expect(faltan("2027-01-10T00:00:00Z", Date.parse("2027-01-09T22:59:00Z"))).toBe("Queda 1 hora");
  });
  it("muestra primero el de su rubro y después el general", () => {
    const lista = [{ rubro: "unas" }, { rubro: null }, { rubro: "barberia" }];
    expect(elegirDesafio(lista, ["barberia"])?.rubro).toBe("barberia");
    expect(elegirDesafio(lista, ["estetica"])?.rubro).toBeNull();
    expect(elegirDesafio(lista.slice(0, 1), [])?.rubro).toBe("unas");
    expect(elegirDesafio([], [])).toBeUndefined();
  });
});

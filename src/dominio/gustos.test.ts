import { describe, expect, it } from "vitest";
import { leerGustos, mezclar, primeroMios, rubrosDe, sumarVista } from "./gustos";

const mio = (x: string) => x.startsWith("m");

describe("mezclar", () => {
  it("pone cuatro propios y uno de otro rubro, en su orden", () =>
    expect(mezclar(["b1", "b2", "m1", "m2", "m3", "m4", "m5", "b3"], mio)).toEqual(["m1", "m2", "m3", "m4", "b1", "m5", "b2", "b3"]));
  it("sin gustos no cambia nada", () => expect(mezclar(["b1", "b2"], () => false)).toEqual(["b1", "b2"]));
  it("no pierde ni repite", () => {
    const l = Array.from({ length: 23 }, (_, i) => (i % 3 ? "b" : "m") + i);
    expect([...mezclar(l, mio)].sort()).toEqual([...l].sort());
  });
});

it("en publicidad, dentro de cada grupo se respeta quién paga más", () =>
  expect(primeroMios(["b1", "m1", "b2", "m2"], mio)).toEqual(["m1", "m2", "b1", "b2"]));

describe("gustos sin cuenta", () => {
  it("cuenta visitas y pide más de una", () => {
    const una = sumarVista(undefined, "unas");
    expect(rubrosDe(leerGustos(una))).toEqual([]);
    expect(rubrosDe(leerGustos(sumarVista(una, "unas")))).toEqual(["unas"]);
  });
  it("lo reciente termina pesando más", () => {
    let c = "barberia:50";
    for (let i = 0; i < 200; i++) c = sumarVista(c, "peluqueria-femenina");
    expect(rubrosDe(leerGustos(c))).toEqual(["peluqueria-femenina"]);
  });
  it("un rubro nuevo entra aunque haya muchos", () => {
    const lleno = "abcdefgh".split("").map((s) => `${s}:9`).join(".");
    expect(leerGustos(sumarVista(lleno, "unas")).get("unas")).toBe(1);
  });
  it("descarta valores rotos", () => expect([...leerGustos("unas:2.<script>:9.x:-1.:3")]).toEqual([["unas", 2]]));
});

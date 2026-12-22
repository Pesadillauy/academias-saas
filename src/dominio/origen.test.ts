import { describe, expect, it } from "vitest";
import { bpsPorEnlace, conDescuento, leerLlegadas, slugCampana, sumarLlegada } from "./origen";

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

describe("origen de los alumnos", () => {
  it("lee solo identificadores válidos y sin repetir", () => {
    expect(leerLlegadas(undefined)).toEqual([]);
    expect(leerLlegadas(`${id(1)},basura,${id(1)},${id(2)}`)).toEqual([id(1), id(2)]);
  });
  it("conserva las primeras llegadas cuando hay muchas", () => {
    const diez = Array.from({ length: 10 }, (_, i) => id(i));
    expect(leerLlegadas(sumarLlegada(diez, id(99)))).toEqual(diez);
  });
  it("descuenta igual que la base", () => {
    expect(conDescuento(199999, 10)).toBe(180000);
    expect(conDescuento(200000, 10)).toBe(180000);
    expect(conDescuento(200000, 0)).toBe(200000);
  });
  it("el enlace nunca sube la comisión del plan", () => {
    const r = { docente_bps: 1000, publicidad_bps: 5000, dias: 30 };
    expect(bpsPorEnlace(2000, r)).toBe(1000);
    expect(bpsPorEnlace(800, r)).toBe(800);
  });
  it("arma la dirección de una campaña", () => {
    expect(slugCampana("  Instagram: Verano 2027 ¡Uñas!")).toBe("instagram-verano-2027-unas");
  });
});

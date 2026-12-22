import { describe, expect, it } from "vitest";
import { aCentavos, puestoEstimado, quedanLugares, type Lugar } from "./publicidad";

const lugar = (posicion: number, peso: number, pagada = true, academia_id: string | null = null, curso_id: string | null = null): Lugar => ({ posicion, peso, pagada, academia_id, curso_id });
const hoy = [lugar(1, 900), lugar(2, 300, false), lugar(3, 200, true, "a", "c")];

describe("puestoEstimado", () => {
  it("quien paga más va primero", () => expect(puestoEstimado(hoy, { academia_id: "b", curso_id: null }, 901)).toBe(1));
  it("a igual monto va después de quien ya estaba", () => expect(puestoEstimado(hoy, { academia_id: "b", curso_id: null }, 900)).toBe(2));
  it("suma lo que el mismo curso ya tiene", () => expect(puestoEstimado(hoy, { academia_id: "a", curso_id: "c" }, 200)).toBe(2));
  it("no suma lo de otro curso de la misma academia", () => expect(puestoEstimado(hoy, { academia_id: "a", curso_id: null }, 150)).toBe(4));
});

it("los lugares de fundadores no bloquean la venta", () => {
  expect(quedanLugares(hoy, { lugares: 3 }, { academia_id: "b", curso_id: null })).toBe(true);
  expect(quedanLugares(hoy, { lugares: 2 }, { academia_id: "b", curso_id: null })).toBe(false);
  expect(quedanLugares(hoy, { lugares: 2 }, { academia_id: "a", curso_id: "c" })).toBe(true);
});

it("lee montos con coma o punto", () => {
  expect([aCentavos("3"), aCentavos("3,5"), aCentavos("4.35"), aCentavos("1.000,00"), aCentavos("-2"), aCentavos("")]).toEqual([300, 350, 435, null, null, null]);
});

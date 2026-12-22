import { expect, it } from "vitest";
import { codigoValido, insigniasVisibles, resumenInvitaciones, type Insignia } from "./invitaciones";

const insignia = (slug: string, tipo?: string, minimo?: number): Insignia => ({ slug, nombre: slug, descripcion: null, criterio: tipo ? { tipo, minimo } : null });

it("de cada tipo muestra solo el nivel más alto", () => {
  const lista = [insignia("uno", "invitaciones", 1), insignia("cinco", "invitaciones", 5), insignia("academia", "invitaciones_academia", 1), insignia("suelta"), insignia("otra")];
  expect(insigniasVisibles(lista).map((i) => i.slug)).toEqual(["cinco", "academia", "suelta", "otra"]);
});
it("suma solo a quienes participaron y no cuenta las anuladas", () => {
  const f = "2026-12-22T00:00:00Z";
  expect(resumenInvitaciones([
    { sumo_en: f, academia_en: f, anulada: false }, { sumo_en: f, academia_en: null, anulada: false },
    { sumo_en: null, academia_en: null, anulada: false }, { sumo_en: f, academia_en: f, anulada: true },
  ])).toEqual({ personas: 2, academias: 1, enCamino: 1, puntos: 300 });
});
it.each(["", "abc", "ABCDEF0123", "abcdef0123%", null])("rechaza el código %s", (v) => expect(codigoValido(v)).toBe(false));
it("acepta un código de la base", () => expect(codigoValido("abcdef0123")).toBe(true));

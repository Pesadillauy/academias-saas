import { expect, it } from "vitest";
import { enlacesRedes, normalizarRedes } from "./redes";

it("acepta las formas habituales de escribir cada dato", () => {
  expect(normalizarRedes({ instagram: "https://www.instagram.com/fade.lab/?hl=es", whatsapp: "+598 99 123-456", sitio: "https://fadelab.uy" }))
    .toEqual({ instagram: "fade.lab", whatsapp: "59899123456", sitio: "https://fadelab.uy/" });
  expect(normalizarRedes({ instagram: "@fadelab" })).toEqual({ instagram: "fadelab" });
});
it("nunca arma enlaces con datos inválidos", () => {
  expect(enlacesRedes({ instagram: "a b", whatsapp: "099123456", sitio: "javascript:alert(1)" })).toEqual([]);
  expect(enlacesRedes({ sitio: "https://banco.com@otro.com" })).toEqual([]);
  expect(enlacesRedes(null)).toEqual([]);
});

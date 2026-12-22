import { describe, expect, it } from "vitest";
import { conAnuncio, duracionEnlace } from "./cookies";

describe("cookies", () => {
  it("solo con permiso el enlace se recuerda después de cerrar el navegador", () => {
    expect(duracionEnlace("si")).toEqual({ maxAge: 2592000 });
    expect(duracionEnlace("no")).toEqual({});
    expect(duracionEnlace(undefined)).toEqual({});
  });
  it("suma el anuncio a la dirección", () => {
    expect(conAnuncio("/", "x")).toBe("/?anuncio=x");
    expect(conAnuncio("/explorar?rubro=unas", "x")).toBe("/explorar?rubro=unas&anuncio=x");
  });
});

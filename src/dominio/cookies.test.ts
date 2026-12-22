import { describe, expect, it } from "vitest";
import { conAnuncio, duracionEnlace, sacarAnuncio } from "./cookies";

describe("cookies", () => {
  it("solo con permiso el enlace se recuerda después de cerrar el navegador", () => {
    expect(duracionEnlace("si")).toEqual({ maxAge: 2592000 });
    expect(duracionEnlace("no")).toEqual({});
    expect(duracionEnlace(undefined)).toEqual({});
  });
  it("suma el anuncio a la dirección", () => {
    expect(conAnuncio("/", "x")).toBe("/?anuncio=x");
    expect(conAnuncio("/explorar?rubro=unas", "x")).toBe("/explorar?rubro=unas&anuncio=x");
    expect(conAnuncio("/planes#precios", "x")).toBe("/planes?anuncio=x#precios");
  });
  it("separa el anuncio sin cambiar el resto de la dirección", () => {
    expect(sacarAnuncio(conAnuncio("/a/fade-lab/barba?x=1#y", "z"))).toEqual({ ruta: "/a/fade-lab/barba?x=1#y", anuncio: "z" });
    expect(sacarAnuncio("/mi-aprendizaje")).toEqual({ ruta: "/mi-aprendizaje" });
  });
});

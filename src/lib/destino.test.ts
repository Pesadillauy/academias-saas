import {expect,it} from "vitest";
import {destinoSeguro} from "./destino";

it.each(["//otro.test","/\\otro.test",null,"https://otro.test","/\n/otro.test"])("rechaza destino %s", valor=>{
  expect(destinoSeguro(valor)).toBe("/mi-aprendizaje");
});
it("conserva el muro y la página después del ingreso",()=>{
  expect(destinoSeguro("/comunidad?p=2")).toBe("/comunidad?p=2");
});

import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { verificarFirmaMux } from "./video/mux";
import { verificarFirmaDaily } from "./vivo/daily";

vi.mock("server-only", () => ({}));

describe("firma de Mux", () => {
  const ahora = 1_800_000_000_000, t = ahora / 1000, cuerpo = '{"id":"1"}';
  const firmar = (secreto: string, momento = t) => `t=${momento},v1=${createHmac("sha256", secreto).update(`${momento}.${cuerpo}`).digest("hex")}`;
  it("acepta la firma correcta", () => expect(() => verificarFirmaMux(cuerpo, firmar("s"), "s", ahora)).not.toThrow());
  it.each([
    ["otro secreto", cuerpo, firmar("x"), "s"],
    ["cuerpo alterado", '{"id":"2"}', firmar("s"), "s"],
    ["firma vieja", cuerpo, firmar("s", t - 301), "s"],
    ["sin cabecera", cuerpo, null, "s"],
    ["secreto sin configurar", cuerpo, firmar(""), undefined],
  ])("rechaza: %s", (_, c, cabecera, secreto) => expect(() => verificarFirmaMux(c, cabecera, secreto, ahora)).toThrow());
});

describe("firma de Daily", () => {
  const secreto = Buffer.from("clave").toString("base64"), cuerpo = '{"id":"1"}';
  const cab = (firma: string) => new Headers({ "x-webhook-timestamp": "123", "x-webhook-signature": firma });
  const buena = createHmac("sha256", "clave").update(`123.${cuerpo}`).digest("base64");
  it("acepta la firma correcta", () => expect(() => verificarFirmaDaily(cuerpo, cab(buena), secreto)).not.toThrow());
  it("rechaza cuerpo alterado, firma ajena y secreto ausente", () => {
    expect(() => verificarFirmaDaily("{}", cab(buena), secreto)).toThrow();
    expect(() => verificarFirmaDaily(cuerpo, cab("x"), secreto)).toThrow();
    expect(() => verificarFirmaDaily(cuerpo, cab(buena), undefined)).toThrow();
  });
});

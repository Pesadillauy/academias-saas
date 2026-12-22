import { describe, expect, it } from "vitest";
import { SubidaPorPartes } from "./subida";

const P = 16 * 256 * 1024;
const bloque = (n: number) => new Blob([new Uint8Array(n)]);
const nunca = async () => {};

describe("SubidaPorPartes", () => {
  it("sube mientras se graba y cierra con el total", async () => {
    const rangos: string[] = [];
    const s = new SubidaPorPartes("u", undefined, async (_u, b, r) => { rangos.push(`${r} ${b.size}`); return r.endsWith("*") ? 308 : 200; }, nunca);
    for (let i = 0; i < 5; i++) { s.agregar(bloque(P / 2)); await new Promise((r) => setTimeout(r, 2)); }
    await s.terminar();
    expect(rangos).toEqual([`bytes 0-${P - 1}/* ${P}`, `bytes ${P}-${2 * P - 1}/* ${P}`, `bytes ${2 * P}-${2.5 * P - 1}/${2.5 * P} ${P / 2}`]);
  });
  it("un archivo múltiplo exacto cierra en la última parte", async () => {
    const rangos: string[] = [];
    const s = new SubidaPorPartes("u", undefined, async (_u, _b, r) => { rangos.push(r); return r.endsWith("*") ? 308 : 201; }, nunca);
    s.agregar(bloque(2 * P));
    await s.terminar();
    expect(rangos).toEqual([`bytes 0-${P - 1}/*`, `bytes ${P}-${2 * P - 1}/${2 * P}`]);
  });
  it("reintenta cortes de red y no pierde el orden", async () => {
    let n = 0;
    const ok: string[] = [];
    const s = new SubidaPorPartes("u", undefined, async (_u, _b, r) => { if (n++ % 2 === 0) throw new Error("red"); ok.push(r); return r.endsWith("*") ? 308 : 200; }, nunca);
    s.agregar(bloque(P + 10));
    await s.terminar();
    expect(ok).toEqual([`bytes 0-${P - 1}/*`, `bytes ${P}-${P + 9}/${P + 10}`]);
  });
  it("informa la falla definitiva", async () => {
    const s = new SubidaPorPartes("u", undefined, async () => 403, nunca);
    s.agregar(bloque(10));
    await expect(s.terminar()).rejects.toThrow("Se cortó");
    await expect(new SubidaPorPartes("u").terminar()).rejects.toThrow("No hay video");
  });
});

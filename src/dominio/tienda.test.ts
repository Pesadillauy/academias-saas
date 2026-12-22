import { describe, expect, it } from "vitest";
import { enlaceConOrigen, leerCarrito, leerProducto, leerVendedor, repartoVenta, totales, whatsappPedido, whatsappProducto } from "./tienda";

const fd = (o: Record<string, string>) => { const f = new FormData(); Object.entries(o).forEach(([k, v]) => f.set(k, v)); return f; };
const ID = "00000000-0000-0000-0000-00000000000a";

describe("tienda", () => {
  it("pide un contacto para vender y normaliza el que recibe", () => {
    expect(leerVendedor(fd({ nombre: "Insumos" }))).toHaveProperty("error");
    expect(leerVendedor(fd({ nombre: "Insumos", whatsapp: "099" }))).toHaveProperty("error");
    expect(leerVendedor(fd({ nombre: "Insumos", whatsapp: "+598 99 123 456", sitio: "insumos.com" }))).toMatchObject({ datos: { whatsapp: "59899123456", sitio: "https://insumos.com/" } });
  });
  it("lee el precio en centavos y rechaza los ambiguos o vacíos", () => {
    const base = { nombre: "Tijera", moneda: "UYU" };
    expect(leerProducto(fd({ ...base, precio: "2500,50", disponible: "on" }))).toMatchObject({ datos: { precio_centavos: 250050, disponible: true, publicado: false } });
    for (const precio of ["", "0", "2.500", "-3", "gratis"]) expect(leerProducto(fd({ ...base, precio }))).toHaveProperty("error");
    expect(leerProducto(fd({ ...base, precio: "10", enlace: "javascript:alert(1)" }))).toHaveProperty("error");
    expect(leerProducto(fd({ ...base, precio: "10", moneda: "XXX" }))).toHaveProperty("error");
  });
  it("marca el origen sin pisar el que ya venga", () => {
    expect(enlaceConOrigen("https://x.com/p?id=1")).toBe("https://x.com/p?id=1&utm_source=pulsolook&utm_medium=tienda");
    expect(enlaceConOrigen("https://x.com/?utm_source=propio")).toBe("https://x.com/?utm_source=propio");
  });
  it("arma los mensajes de WhatsApp", () => {
    expect(decodeURIComponent(whatsappProducto("598991", "Tijera & peine", "https://p.com/1"))).toContain('"Tijera & peine"');
    expect(decodeURIComponent(whatsappPedido("598991", [{ nombre: "Tijera", cantidad: 2, precio_centavos: 1, moneda: "UYU" }]))).toContain("2 x Tijera");
  });
  it("no mezcla monedas y el reparto cierra", () => {
    expect(totales([{ cantidad: 2, precio_centavos: 100, moneda: "UYU" }, { cantidad: 1, precio_centavos: 50, moneda: "USD" }, { cantidad: 1, precio_centavos: 5, moneda: "UYU" }])).toEqual([{ moneda: "UYU", centavos: 205 }, { moneda: "USD", centavos: 50 }]);
    const r = repartoVenta(33333, 1000);
    expect(r).toEqual({ comision: 3333, vendedor: 30000 });
  });
  it("descarta un carrito dañado", () => {
    expect(leerCarrito(null)).toEqual({});
    expect(leerCarrito("{mal")).toEqual({});
    expect(leerCarrito("null")).toEqual({});
    expect(leerCarrito(JSON.stringify({ [ID]: 2, otro: 1, "00000000-0000-0000-0000-00000000000b": -1 }))).toEqual({ [ID]: 2 });
  });
});

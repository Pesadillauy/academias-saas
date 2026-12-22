import { aplicarBps } from "@/dominio/dinero";
import { normalizarRedes } from "@/dominio/redes";
import { aCentavos } from "@/dominio/publicidad";

/**
 * Tienda de marcas y vendedores. Hoy la compra se cierra con el vendedor y PulsoLook cuenta las consultas.
 * El pago adentro, con comisión por venta, está en `pedidos.ts`. Puro, sin IO.
 */
export const MAX_FOTOS_PRODUCTO = 6;
export const MAX_CARRITO = 30;
export const MAX_UNIDADES = 99;
export const MONEDAS_TIENDA = ["UYU", "USD", "ARS", "BRL", "CLP", "COP", "MXN", "PEN", "PYG", "BOB"];

export type EstadoVendedor = "pendiente" | "aprobado" | "rechazado" | "suspendido";
export type TipoConteo = "vista" | "whatsapp" | "sitio" | "carrito";
export interface Vendedor {
  id: string; slug: string; nombre: string; descripcion: string | null; logo_url: string | null; whatsapp: string | null; sitio: string | null;
  ciudad: string | null; envios: string | null; estado: EstadoVendedor; motivo: string | null;
}
export interface Producto {
  id: string; vendedor_id: string; nombre: string; marca: string | null; descripcion: string | null; precio_centavos: number; moneda: string;
  fotos: string[]; enlace: string | null; disponible: boolean; publicado: boolean; oculto: boolean; stock: number | null;
}

const texto = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max) || null;

export type DatosVendedor = Pick<Vendedor, "nombre" | "descripcion" | "whatsapp" | "sitio" | "ciudad" | "envios">;
export function leerVendedor(fd: FormData): { datos: DatosVendedor } | { error: string } {
  const nombre = texto(fd, "nombre", 80), whatsapp = texto(fd, "whatsapp", 30), sitio = texto(fd, "sitio", 500);
  const redes = normalizarRedes({ whatsapp, sitio });
  if (!nombre || nombre.length < 2) return { error: "Escribí el nombre de tu marca o tienda" };
  if (whatsapp && !redes.whatsapp) return { error: "Escribí el WhatsApp con código de país. Ejemplo: +598 99 123 456" };
  if (sitio && !redes.sitio) return { error: "Revisá tu página. Ejemplo: https://tumarca.com" };
  if (!redes.whatsapp && !redes.sitio) return { error: "Cargá tu WhatsApp o tu página: es por donde te van a comprar" };
  return { datos: { nombre, descripcion: texto(fd, "descripcion", 600), whatsapp: redes.whatsapp ?? null, sitio: redes.sitio ?? null, ciudad: texto(fd, "ciudad", 80), envios: texto(fd, "envios", 200) } };
}

export type DatosProducto = Pick<Producto, "nombre" | "marca" | "descripcion" | "precio_centavos" | "moneda" | "enlace" | "disponible" | "publicado" | "stock">;
export function leerProducto(fd: FormData): { datos: DatosProducto } | { error: string } {
  const nombre = texto(fd, "nombre", 120), enlace = texto(fd, "enlace", 500), moneda = String(fd.get("moneda"));
  const precio = aCentavos(String(fd.get("precio") ?? ""));
  if (!nombre || nombre.length < 2) return { error: "Escribí el nombre del producto" };
  if (!precio) return { error: "Revisá el precio. Escribilo sin puntos, por ejemplo 2500 o 2500,50" };
  if (!MONEDAS_TIENDA.includes(moneda)) return { error: "Elegí la moneda" };
  const sitio = enlace ? normalizarRedes({ sitio: enlace }).sitio : undefined;
  if (enlace && !sitio) return { error: "Revisá el enlace del producto. Tiene que empezar con https://" };
  const cuantos = texto(fd, "stock", 10), stock = cuantos === null ? null : Number(cuantos);
  if (stock !== null && !(Number.isInteger(stock) && stock >= 0 && stock <= 100000)) return { error: "Revisá cuántas unidades te quedan" };
  return { datos: { nombre, marca: texto(fd, "marca", 80), descripcion: texto(fd, "descripcion", 3000), precio_centavos: precio, moneda, enlace: sitio ?? null, stock, disponible: fd.get("disponible") === "on" && stock !== 0, publicado: fd.get("publicado") === "on" } };
}

/** Marca de dónde viene la visita: así el vendedor también la ve en las estadísticas de su página. */
export function enlaceConOrigen(url: string): string {
  const u = URL.parse(url);
  if (!u) return url;
  if (!u.searchParams.has("utm_source")) { u.searchParams.set("utm_source", "pulsolook"); u.searchParams.set("utm_medium", "tienda"); }
  return u.href;
}

export const whatsappProducto = (numero: string, nombre: string, url: string) =>
  `https://wa.me/${numero}?text=${encodeURIComponent(`Hola, vi "${nombre}" en PulsoLook y quiero consultar por la compra.\n${url}`)}`;

export interface Renglon { nombre: string; cantidad: number; precio_centavos: number; moneda: string }
export const whatsappPedido = (numero: string, renglones: Renglon[]) =>
  `https://wa.me/${numero}?text=${encodeURIComponent(`Hola, armé este pedido en PulsoLook:\n${renglones.map((r) => `${r.cantidad} x ${r.nombre}`).join("\n")}\n¿Tenés disponible y cómo coordinamos el pago y el envío?`)}`;

/** Suma por moneda: un pedido puede mezclar precios en pesos y en dólares. */
export function totales(renglones: Pick<Renglon, "cantidad" | "precio_centavos" | "moneda">[]): { moneda: string; centavos: number }[] {
  const suma = new Map<string, number>();
  for (const r of renglones) suma.set(r.moneda, (suma.get(r.moneda) ?? 0) + r.precio_centavos * r.cantidad);
  return [...suma].map(([moneda, centavos]) => ({ moneda, centavos }));
}

/** Cómo se reparte una venta con la compra directa. No descuenta lo que cobre el medio de pago. */
export function repartoVenta(centavos: number, bps: number) {
  const comision = aplicarBps(centavos, bps);
  return { comision, vendedor: centavos - comision };
}

/** 1250 → "12,5 %". */
export const porcentaje = (bps: number) => `${String(bps / 100).replace(".", ",")} %`;
/** "1 vista", "3 vistas". */
export const cuenta = (n: number, uno: string) => `${n} ${uno}${n === 1 ? "" : "s"}`;

/** Lo guardado en el navegador: id del producto → unidades. Descarta lo que no tenga ese formato. */
export function leerCarrito(guardado: string | null): Record<string, number> {
  let v: unknown;
  try { v = JSON.parse(guardado ?? "{}"); } catch { return {}; }
  if (!v || typeof v !== "object") return {};
  return Object.fromEntries(Object.entries(v).filter(([id, n]) => /^[0-9a-f-]{36}$/.test(id) && Number.isInteger(n) && n > 0 && n <= MAX_UNIDADES).slice(0, MAX_CARRITO));
}

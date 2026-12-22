import { aCentavos } from "@/dominio/publicidad";

/** Pedidos pagados adentro de PulsoLook. Los importes que valen los calcula la base (0065). Puro, sin IO. */
export type EstadoPedido = "pendiente" | "pagado" | "enviado" | "entregado" | "devolucion" | "reembolsado" | "cancelado";
export type Entrega = "envio" | "retiro";
export interface DatosEntrega { nombre: string; telefono: string; notas?: string; direccion?: string; ciudad?: string; departamento?: string; retiro?: string }
export interface Pedido {
  id: string; numero: number; comprador_id: string; vendedor_id: string; estado: EstadoPedido; estado_previo: EstadoPedido | null; moneda: string;
  productos_centavos: number; envio_centavos: number; total_centavos: number; comision_bps: number; comision_centavos: number; costo_cobro_centavos: number | null;
  entrega: Entrega; datos_entrega: DatosEntrega; url_checkout: string | null; id_pago: string | null; seguimiento: string | null; motivo_devolucion: string | null;
  vence_en: string; creado_en: string; pagado_en: string | null; enviado_en: string | null; entregado_en: string | null; devolucion_en: string | null; reembolsado_en: string | null;
}
export interface ItemPedido { renglon: number; producto_id: string | null; nombre: string; foto: string | null; precio_centavos: number; cantidad: number }

export const DEPARTAMENTOS = ["Artigas", "Canelones", "Cerro Largo", "Colonia", "Durazno", "Flores", "Florida", "Lavalleja", "Maldonado", "Montevideo", "Paysandú", "Río Negro", "Rivera", "Rocha", "Salto", "San José", "Soriano", "Tacuarembó", "Treinta y Tres"];
/** Días corridos desde que se recibe. Ley 17.250, artículo 16, con la redacción de la ley 20.531. */
export const DIAS_ARREPENTIMIENTO = 10;
/** Pesos de la cuenta de cobro: Mercado Pago cobra en la moneda del país del vendedor. */
export const MONEDA_PAGO = "UYU";

export const ETIQUETA_PEDIDO: Record<EstadoPedido, readonly ["stone" | "verde" | "ambar" | "rojo" | "azul", string]> = {
  pendiente: ["ambar", "Falta pagar"], pagado: ["azul", "Pago recibido"], enviado: ["azul", "En camino"], entregado: ["verde", "Entregado"],
  devolucion: ["ambar", "Devolución en curso"], reembolsado: ["stone", "Dinero devuelto"], cancelado: ["stone", "No se pagó"],
};

const dia = (iso: string | Date) => Date.parse(new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Montevideo" }));
/** Último día para arrepentirse, como fecha. null si todavía no se entregó: el plazo no empezó. */
export const ultimoDiaArrepentimiento = (entregadoEn: string | null) => (entregadoEn ? new Date(dia(entregadoEn) + DIAS_ARREPENTIMIENTO * 86400000) : null);
export function puedeArrepentirse(p: Pick<Pedido, "estado" | "entregado_en">, ahora = new Date()): boolean {
  if (!["pagado", "enviado", "entregado"].includes(p.estado)) return false;
  const ultimo = ultimoDiaArrepentimiento(p.entregado_en);
  return !ultimo || dia(ahora) <= ultimo.getTime();
}
/** Un pedido sin pagar deja de guardar el stock al vencer. */
export const vencido = (p: Pick<Pedido, "estado" | "vence_en">, ahora = Date.now()) => p.estado === "pendiente" && Date.parse(p.vence_en) <= ahora;

export interface EntregaTienda { envio_centavos: number | null; envio_gratis_desde: number | null; retiro: string | null }
export function costoEnvio(t: EntregaTienda, entrega: Entrega, productosCentavos: number): number {
  if (entrega === "retiro" || t.envio_centavos === null) return 0;
  return t.envio_gratis_desde !== null && productosCentavos >= t.envio_gratis_desde ? 0 : t.envio_centavos;
}

/** RUT uruguayo: 12 dígitos con el último de control. */
export function rutValido(rut: string): boolean {
  if (!/^\d{12}$/.test(rut)) return false;
  const suma = [4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2].reduce((s, peso, i) => s + peso * Number(rut[i]), 0);
  const control = 11 - (suma % 11);
  return control !== 10 && (control === 11 ? 0 : control) === Number(rut[11]);
}

const texto = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);

export interface DatosCobro { fiscales: { razon_social: string; rut: string; domicilio: string; correo: string }; entrega: EntregaTienda }
export function leerCobro(fd: FormData): { datos: DatosCobro } | { error: string } {
  const razon_social = texto(fd, "razon_social", 120), rut = texto(fd, "rut", 20).replace(/[\s.-]/g, ""), domicilio = texto(fd, "domicilio", 200), correo = texto(fd, "correo", 120);
  if (razon_social.length < 2) return { error: "Escribí el nombre o razón social con que facturás" };
  if (!rutValido(rut)) return { error: "Revisá el RUT: son 12 números" };
  if (domicilio.length < 5) return { error: "Escribí el domicilio de tu empresa" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return { error: "Revisá el correo de tu tienda" };
  const envia = fd.get("envia") === "on", retiro = fd.get("retira") === "on" ? texto(fd, "retiro", 200) : null;
  if (!envia && fd.get("retira") !== "on") return { error: "Elegí al menos una forma de entrega" };
  if (retiro !== null && retiro.length < 5) return { error: "Escribí dónde se retira" };
  const crudo = texto(fd, "envio", 20), desde = texto(fd, "gratis_desde", 20);
  // aCentavos no acepta 0, y un envío gratis es válido.
  const costo = !envia ? null : /^0+([.,]0+)?$/.test(crudo) ? 0 : aCentavos(crudo);
  if (envia && (costo === null || costo > 10000000)) return { error: "Revisá el costo del envío. Si es gratis, poné 0" };
  const gratis = envia && desde ? aCentavos(desde) : null;
  if (envia && desde && !gratis) return { error: "Revisá desde qué importe el envío es gratis" };
  return { datos: { fiscales: { razon_social, rut, domicilio, correo }, entrega: { envio_centavos: costo, envio_gratis_desde: gratis, retiro } } };
}

export interface DatosCompra { vendedor: string; items: { id: string; cantidad: number }[]; entrega: Entrega; datos: DatosEntrega; total: number }
export function leerCompra(fd: FormData): { compra: DatosCompra } | { error: string } {
  let items: unknown;
  try { items = JSON.parse(String(fd.get("items") ?? "[]")); } catch { items = []; }
  if (!Array.isArray(items) || !items.length || !items.every((i) => /^[0-9a-f-]{36}$/.test(i?.id) && Number.isInteger(i?.cantidad) && i.cantidad > 0)) return { error: "Tu pedido está vacío" };
  const entrega = fd.get("entrega") === "retiro" ? "retiro" : "envio";
  const datos: DatosEntrega = { nombre: texto(fd, "nombre", 80), telefono: texto(fd, "telefono", 30), notas: texto(fd, "notas", 300) };
  if (datos.nombre.length < 2 || datos.telefono.replace(/\D/g, "").length < 6) return { error: "Completá tu nombre y tu teléfono" };
  if (entrega === "envio") {
    Object.assign(datos, { direccion: texto(fd, "direccion", 200), ciudad: texto(fd, "ciudad", 80), departamento: texto(fd, "departamento", 40) });
    if (datos.direccion!.length < 4 || datos.ciudad!.length < 2 || !DEPARTAMENTOS.includes(datos.departamento!)) return { error: "Completá la dirección de entrega" };
  }
  if (fd.get("acepto") !== "on") return { error: "Para comprar tenés que aceptar los términos" };
  return { compra: { vendedor: String(fd.get("vendedor")), items: items.map(({ id, cantidad }) => ({ id, cantidad })), entrega, datos, total: Number(fd.get("total")) } };
}

/** Lo que le queda al vendedor. El costo del medio de pago puede faltar mientras no lo informan. */
export const paraVendedor = (p: Pick<Pedido, "total_centavos" | "comision_centavos" | "costo_cobro_centavos">) => p.total_centavos - p.comision_centavos - (p.costo_cobro_centavos ?? 0);

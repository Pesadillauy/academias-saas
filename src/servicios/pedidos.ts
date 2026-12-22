import "server-only";
import { adaptadorCobros, type Credenciales, type PagoVendedor } from "@/adaptadores/cobros";
import { formatearMonto } from "@/dominio/dinero";
import type { DatosCompra, Pedido } from "@/dominio/pedidos";
import { cifrar, descifrar } from "@/lib/cifrado";
import { cobrosDePrueba, env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { despacharAvisos } from "@/servicios/avisos";
import { avisar } from "@/servicios/correo";
import { procesarUnaVez } from "@/servicios/idempotencia";
import { registroEventos } from "@/servicios/webhooks";

const RENOVAR_ANTES = 30 * 86400000;
const NO_COBRA = () => "Esta tienda no puede cobrar en este momento. Escribile por WhatsApp";

// ---------------------------------------------------------------------------
// Cuentas de los vendedores
// ---------------------------------------------------------------------------
const cifradas = (c: Credenciales) => {
  const { secreto } = adaptadorCobros();
  return { acceso: cifrar(c.acceso, secreto), refresco: cifrar(c.refresco, secreto), cuenta_externa: c.cuenta, vence_en: c.venceEn };
};

export async function guardarConexion(vendedorId: string, c: Credenciales) {
  const { error } = await crearClienteAdmin().from("vendedor_cobros")
    .update({ ...cifradas(c), proveedor: adaptadorCobros().nombre, prueba: cobrosDePrueba, conectado_en: new Date().toISOString() }).eq("vendedor_id", vendedorId).select("vendedor_id").single();
  if (error) throw new Error(error.message);
}

export async function quitarConexion(vendedorId: string) {
  const { error } = await crearClienteAdmin().from("vendedor_cobros").update({ conectado_en: null }).eq("vendedor_id", vendedorId);
  if (error) throw new Error(error.message);
}

/**
 * Permiso para cobrar o devolver en nombre del vendedor. Se renueva solo.
 * Sigue sirviendo después de desconectar: hace falta para devolver ventas anteriores.
 */
async function accesoDe(vendedorId: string): Promise<string> {
  const db = crearClienteAdmin(), cobros = adaptadorCobros();
  const { data: c } = await db.from("vendedor_cobros").select("acceso, refresco, vence_en, prueba, proveedor").eq("vendedor_id", vendedorId).maybeSingle();
  if (!c?.acceso || c.proveedor !== cobros.nombre || c.prueba !== cobrosDePrueba) throw new Error(NO_COBRA());
  const acceso = descifrar(c.acceso, cobros.secreto), vence = Date.parse(c.vence_en);
  if (vence - Date.now() > RENOVAR_ANTES) return acceso;
  try {
    const nuevas = await cobros.renovar(descifrar(c.refresco, cobros.secreto));
    // Solo si nadie lo renovó antes: el permiso de renovación sirve una vez.
    await db.from("vendedor_cobros").update(cifradas(nuevas)).eq("vendedor_id", vendedorId).eq("refresco", c.refresco);
    return nuevas.acceso;
  } catch (e) {
    if (vence > Date.now()) return acceso;
    console.error("[cobros] no se pudo renovar", e instanceof Error ? e.message : e);
    throw new Error(NO_COBRA());
  }
}

/** Un vendedor que no vende por meses no tiene que volver a conectar su cuenta. Corre solo. */
export async function renovarConexiones() {
  if (!adaptadorCobros().listo) return;
  const { data } = await crearClienteAdmin().from("vendedor_cobros").select("vendedor_id").not("conectado_en", "is", null).lt("vence_en", new Date(Date.now() + RENOVAR_ANTES).toISOString()).limit(50);
  for (const { vendedor_id } of data ?? []) await accesoDe(vendedor_id).catch(() => {});
}

// ---------------------------------------------------------------------------
// Comprar
// ---------------------------------------------------------------------------
/** Crea el pedido con los precios de la base y devuelve dónde pagarlo. */
export async function iniciarPedido(c: DatosCompra): Promise<string> {
  const db = await crearClienteServidor(), cobros = adaptadorCobros();
  const { data: { user } } = await db.auth.getUser();
  if (!user) throw new Error("Ingresá para comprar");
  const { data, error } = await db.rpc("crear_pedido", { p_vendedor: c.vendedor, p_items: c.items, p_entrega: c.entrega, p_datos: c.datos, p_total: c.total, p_proveedor: cobros.nombre });
  if (error) throw new Error(error.message);
  const p = data as Pedido, admin = crearClienteAdmin();
  try {
    const { data: v } = await admin.from("vendedores").select("nombre").eq("id", p.vendedor_id).single();
    const { idExterno, urlPago } = await cobros.crearCobro(await accesoDe(p.vendedor_id), {
      pedidoId: p.id, titulo: `Pedido ${p.numero} en ${v?.nombre ?? "PulsoLook"}`, montoCentavos: Number(p.total_centavos), comisionCentavos: Number(p.comision_centavos), moneda: p.moneda,
      compradorEmail: user.email, venceEn: new Date(p.vence_en).toISOString(),
      urlVuelta: urlSitio(`/compras/${p.id}`, env.NEXT_PUBLIC_SITIO_URL), urlWebhook: urlSitio(`/api/webhooks/tienda/${p.id}`, env.NEXT_PUBLIC_SITIO_URL),
    });
    await admin.from("pedidos").update({ id_checkout: idExterno, url_checkout: urlPago }).eq("id", p.id);
    return urlPago;
  } catch (e) {
    // Sin dónde pagarlo el pedido no sirve: se libera el stock.
    await admin.from("pedidos").update({ estado: "cancelado" }).eq("id", p.id).eq("estado", "pendiente");
    console.error("[pedido]", e instanceof Error ? e.message : e);
    throw new Error(e instanceof Error && e.message === NO_COBRA() ? e.message : "No pudimos abrir el pago. Probá de nuevo en unos minutos");
  }
}

// ---------------------------------------------------------------------------
// Lo que informa el medio de pago
// ---------------------------------------------------------------------------
async function aplicarPago(pedidoId: string, vendedorId: string, pago: PagoVendedor) {
  const db = crearClienteAdmin();
  if (pago.pedidoId !== pedidoId) throw new Error("El pago es de otro pedido");
  if (pago.estado === "aprobado") {
    const { data: antes } = await db.from("pedidos").select("id_pago").eq("id", pedidoId).single();
    if (antes?.id_pago && antes.id_pago !== pago.id) {
      // Pagó dos veces el mismo pedido: el segundo pago vuelve entero.
      await adaptadorCobros().devolver(await accesoDe(vendedorId), pago.id);
      return;
    }
    const { data: nuevo, error } = await db.rpc("pedido_pagado", { p_pedido: pedidoId, p_pago: pago.id, p_monto: pago.montoCentavos, p_moneda: pago.moneda, p_costo: pago.costoCentavos });
    if (error) throw new Error(error.message);
    if (nuevo) await avisarPedido(pedidoId, "pagado");
  } else if (pago.estado === "reembolsado") {
    const { data: nuevo, error } = await db.rpc("pedido_reembolsado", { p_pedido: pedidoId, p_pago: pago.id });
    if (error) throw new Error(error.message);
    if (nuevo) await avisarPedido(pedidoId, "reembolsado");
  } else return;
  despacharAvisos();
}

/** El aviso solo dice qué pago mirar. El estado y el importe se leen siempre del medio de pago. */
export async function procesarAvisoPedido(pedidoId: string, req: Request) {
  const cobros = adaptadorCobros(), cuerpo = await req.text();
  const aviso = cobros.leerAviso({ cuerpo, headers: req.headers, url: new URL(req.url) });
  if (!aviso) return { ignorado: true };
  const { data: p } = await crearClienteAdmin().from("pedidos").select("vendedor_id").eq("id", pedidoId).eq("proveedor", cobros.nombre).maybeSingle();
  if (!p) return { ignorado: true };
  const pago = await cobros.leerPago(await accesoDe(p.vendedor_id), aviso.idPago);
  const evento = { proveedor: cobros.nombre, id: `pedido:${pago.id}:${pago.estado}`, tipo: `pedido_${pago.estado}`, payload: { pedido: pedidoId, pago: pago.id, estado: pago.estado } };
  return procesarUnaVez(registroEventos(evento), () => aplicarPago(pedidoId, p.vendedor_id, pago));
}

/** Por si el aviso se demora o se pierde: al abrir un pedido sin pagar se pregunta por su pago. */
export async function revisarPago(p: Pick<Pedido, "id" | "vendedor_id">): Promise<void> {
  try {
    const pagos = await adaptadorCobros().pagosDe(await accesoDe(p.vendedor_id), p.id);
    const pago = pagos.find((x) => x.estado === "aprobado");
    if (pago) await aplicarPago(p.id, p.vendedor_id, pago);
  } catch (e) {
    console.error("[pedido] revisar", e instanceof Error ? e.message : e);
  }
}

/** Devuelve todo el dinero. Quien llama ya comprobó que puede hacerlo. */
export async function devolverPedido(p: Pick<Pedido, "id" | "vendedor_id" | "id_pago">) {
  if (!p.id_pago) throw new Error("Este pedido no tiene un pago para devolver");
  try {
    await adaptadorCobros().devolver(await accesoDe(p.vendedor_id), p.id_pago);
  } catch (e) {
    console.error("[pedido] devolver", e instanceof Error ? e.message : e);
    throw new Error("Mercado Pago no pudo hacer la devolución. Revisá que haya saldo en la cuenta del vendedor y probá de nuevo");
  }
  const { data: nuevo, error } = await crearClienteAdmin().rpc("pedido_reembolsado", { p_pedido: p.id, p_pago: p.id_pago });
  if (error) throw new Error(error.message);
  if (nuevo) await avisarPedido(p.id, "reembolsado");
  despacharAvisos();
}

// ---------------------------------------------------------------------------
// Correos
// ---------------------------------------------------------------------------
export async function avisarPedido(id: string, que: "pagado" | "enviado" | "devolucion" | "reembolsado") {
  const { data } = await crearClienteAdmin().from("pedidos").select("id, numero, comprador_id, total_centavos, moneda, seguimiento, motivo_devolucion, vendedores(nombre, perfil_id, vendedor_cobros(razon_social, rut, domicilio, correo)), pedido_items(nombre, cantidad)").eq("id", id).single();
  if (!data) return;
  const v = data.vendedores as unknown as { nombre: string; perfil_id: string; vendedor_cobros: { razon_social: string; rut: string; domicilio: string; correo: string } | null };
  const c = v.vendedor_cobros;
  const base = {
    tipo: "pedido" as const, que, numero: data.numero, tienda: v.nombre, vende: c ? `${c.razon_social}, RUT ${c.rut}, ${c.domicilio}, ${c.correo}` : v.nombre,
    items: (data.pedido_items as { nombre: string; cantidad: number }[]).map((i) => `${i.cantidad} x ${i.nombre}`), total: formatearMonto({ centavos: Number(data.total_centavos), moneda: data.moneda }), seguimiento: data.seguimiento, motivo: data.motivo_devolucion,
  };
  if (que !== "devolucion") await avisar(data.comprador_id, `pedido-${id}-${que}`, { ...base, para: "comprador", ruta: `/compras/${id}` });
  if (que === "pagado" || que === "devolucion") await avisar(v.perfil_id, `venta-${id}-${que}`, { ...base, para: "vendedor", ruta: `/vender/ventas/${id}` });
}

"use server";
import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { idPagoDemo } from "@/adaptadores/cobros/demo";
import { adaptadorCobros } from "@/adaptadores/cobros";
import { leerCobro, leerCompra } from "@/dominio/pedidos";
import { COOKIE_CONEXION, opcionesConexion, urlRetorno } from "@/lib/conexion-cobros";
import { cobrosDePrueba, env } from "@/lib/env";
import { listarPedidos, obtenerPedido } from "@/lib/pedidos";
import { urlSitio } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { compraDirecta, contextoConTienda } from "@/lib/tienda";
import { despacharAvisos } from "@/servicios/avisos";
import { avisarPedido, devolverPedido, iniciarPedido, quitarConexion } from "@/servicios/pedidos";

function volver(ruta: string, clave: "ok" | "error", mensaje: string): never {
  redirect(`${ruta}?${clave}=${encodeURIComponent(mensaje)}`);
}
const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e));
async function sesion() {
  const db = await crearClienteServidor(), { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=/compras");
  return { db, user };
}

// ---------------------------------------------------------------------------
// Quien vende: datos y cuenta de cobro
// ---------------------------------------------------------------------------
const COBROS = "/vender/cobros";
export async function guardarCobro(fd: FormData) {
  const { db, vendedor } = await contextoConTienda(COBROS);
  const r = leerCobro(fd);
  if ("error" in r) volver(COBROS, "error", r.error);
  const { fiscales, entrega } = r.datos;
  const { data: habia, error: e1 } = await db.from("vendedor_cobros").update(fiscales).eq("vendedor_id", vendedor.id).select("vendedor_id").maybeSingle();
  const { error: e2 } = habia || e1 ? { error: e1 } : await db.from("vendedor_cobros").insert({ ...fiscales, vendedor_id: vendedor.id });
  const { error: e3 } = await db.from("vendedores").update(entrega).eq("id", vendedor.id);
  if (e2 || e3) volver(COBROS, "error", "No pudimos guardar. Volvé a intentarlo en unos minutos.");
  revalidatePath("/", "layout");
  volver(COBROS, "ok", "Datos guardados");
}

/** Lleva a Mercado Pago a autorizar. Con cobros de prueba solo se conectan cuentas de administración. */
export async function conectarCobros() {
  const { db, vendedor } = await contextoConTienda(COBROS), cobros = adaptadorCobros();
  if (!cobros.listo || (cobrosDePrueba && !(await compraDirecta()))) volver(COBROS, "error", "Todavía no se pueden conectar cuentas. Te vamos a avisar");
  const { data } = await db.from("vendedor_cobros").select("vendedor_id").eq("vendedor_id", vendedor.id).maybeSingle();
  if (!data) volver(COBROS, "error", "Primero guardá los datos de tu empresa");
  const estado = randomBytes(24).toString("hex"), verificador = randomBytes(48).toString("hex");
  (await cookies()).set(COOKIE_CONEXION, `${estado}.${verificador}`, opcionesConexion);
  redirect(cobros.urlConexion({ estado, desafio: createHash("sha256").update(verificador).digest("base64url"), vuelta: urlRetorno() }));
}

export async function desconectarCobros() {
  const { vendedor } = await contextoConTienda(COBROS);
  try { await quitarConexion(vendedor.id); } catch { volver(COBROS, "error", "No pudimos desconectarla. Probá de nuevo"); }
  revalidatePath("/", "layout");
  volver(COBROS, "ok", "Tu cuenta quedó desconectada. Ya no vas a recibir pedidos pagos");
}

// ---------------------------------------------------------------------------
// Quien compra
// ---------------------------------------------------------------------------
/** Devuelve el error para que nadie pierda la dirección que escribió. */
export async function comprar(_: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  await sesion();
  const r = leerCompra(fd);
  if ("error" in r) return r;
  let url: string;
  try { url = await iniciarPedido(r.compra); } catch (e) { return { error: mensajeDe(e) }; }
  redirect(url);
}

export async function recibiPedido(fd: FormData) {
  const { db } = await sesion(), id = String(fd.get("id"));
  const { error } = await db.rpc("pedido_entregar", { p_pedido: id });
  revalidatePath("/compras", "layout");
  volver(`/compras/${id}`, error ? "error" : "ok", error?.message ?? "¡Que lo disfrutes!");
}

/** Si no había salido, el dinero vuelve en el momento. Si no, lo devuelve el vendedor al recibir el producto. */
export async function pedirDevolucion(fd: FormData) {
  const { db, user } = await sesion(), id = String(fd.get("id")), ruta = `/compras/${id}`;
  const p = await obtenerPedido(id, { comprador: user.id });
  if (!p) volver("/compras", "error", "Ese pedido no existe");
  const { data: antes, error } = await db.rpc("pedido_arrepentirse", { p_pedido: id, p_motivo: String(fd.get("motivo") ?? "") });
  if (error) volver(ruta, "error", error.message);
  let devuelto = false;
  if (antes === "pagado") try { await devolverPedido(p); devuelto = true; } catch { /* lo devuelve el vendedor */ }
  if (!devuelto) { await avisarPedido(id, "devolucion"); despacharAvisos(); }
  revalidatePath("/compras", "layout");
  volver(ruta, "ok", devuelto ? "Listo, ya te devolvimos el dinero" : "Le avisamos al vendedor");
}

// ---------------------------------------------------------------------------
// Quien vende: pedidos
// ---------------------------------------------------------------------------
export async function enviarPedido(fd: FormData) {
  const { db } = await contextoConTienda("/vender/ventas"), id = String(fd.get("id")), primera = fd.get("primera") === "1";
  const { error } = await db.rpc("pedido_enviar", { p_pedido: id, p_seguimiento: String(fd.get("seguimiento") ?? "") });
  if (error) volver(`/vender/ventas/${id}`, "error", error.message);
  if (primera) { await avisarPedido(id, "enviado"); despacharAvisos(); }
  revalidatePath("/vender/ventas", "layout");
  volver(`/vender/ventas/${id}`, "ok", primera ? "Listo, le avisamos a quien compró" : "Seguimiento guardado");
}

export async function entregarPedido(fd: FormData) {
  const { db } = await contextoConTienda("/vender/ventas"), id = String(fd.get("id"));
  const { error } = await db.rpc("pedido_entregar", { p_pedido: id });
  revalidatePath("/vender/ventas", "layout");
  volver(`/vender/ventas/${id}`, error ? "error" : "ok", error?.message ?? "Pedido entregado");
}

export async function devolverDinero(fd: FormData) {
  const { vendedor } = await contextoConTienda("/vender/ventas"), id = String(fd.get("id")), ruta = `/vender/ventas/${id}`;
  const p = await obtenerPedido(id, { vendedor: vendedor.id });
  if (!p) volver("/vender/ventas", "error", "Ese pedido no existe");
  if (!p.pagado_en || p.reembolsado_en) volver(ruta, "error", "Este pedido no tiene un pago para devolver");
  let error = "";
  try { await devolverPedido(p); } catch (e) { error = mensajeDe(e); }
  revalidatePath("/vender/ventas", "layout");
  volver(ruta, error ? "error" : "ok", error || "Devolviste el dinero. La comisión de PulsoLook también se te devolvió");
}

/** Administración devuelve cuando el vendedor no lo hizo. */
export async function devolverComoAdmin(fd: FormData) {
  const { db, user } = await sesion(), ruta = "/admin/tienda";
  const { data: yo } = await db.from("perfiles").select("rol").eq("id", user.id).single();
  if (yo?.rol !== "admin") redirect("/");
  const { data: p } = await db.from("pedidos").select("id, vendedor_id, id_pago, estado").eq("id", String(fd.get("id"))).eq("estado", "devolucion").maybeSingle();
  if (!p) volver(ruta, "error", "Ese pedido ya no espera una devolución");
  let error = "";
  try { await devolverPedido(p); } catch (e) { error = mensajeDe(e); }
  revalidatePath(ruta);
  volver(ruta, error ? "error" : "ok", error || "Dinero devuelto");
}

// ---------------------------------------------------------------------------
/** Pasarela simulada: llama al webhook real, como lo haría Mercado Pago. */
export async function pagarPedidoDemo(fd: FormData) {
  if (env.PROVEEDOR_PAGOS !== "demo") redirect("/");
  const { user } = await sesion(), aprobado = fd.get("resultado") === "ok";
  const p = (await listarPedidos({ comprador: user.id }))?.find((x) => x.id === fd.get("id") && x.estado === "pendiente");
  if (!p) redirect("/compras");
  const r = await fetch(urlSitio(`/api/webhooks/tienda/${p.id}`, env.NEXT_PUBLIC_SITIO_URL), { method: "POST", body: JSON.stringify({ id: idPagoDemo(p.id, Number(p.total_centavos), p.moneda, aprobado) }) });
  if (!r.ok) throw new Error(await r.text());
  redirect(`/compras/${p.id}?${aprobado ? "payment_id=demo" : "status=rejected"}`);
}

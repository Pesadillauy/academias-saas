"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { MAX_CARRITO, MAX_FOTOS_PRODUCTO, leerProducto, leerVendedor, type TipoConteo } from "@/dominio/tienda";
import { slugificar } from "@/dominio/slug";
import { empresaCargada } from "@/lib/contacto";
import { cobrosDePrueba } from "@/lib/env";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { buscarProductos, contextoConTienda, contextoVendedor, tiendasConPago, type ProductoTarjeta } from "@/lib/tienda";
import { subirImagen } from "@/servicios/imagenes";
import { borrarFotos } from "@/servicios/perfil-publico";

const uuid = z.string().uuid();
const TIPOS: TipoConteo[] = ["vista", "whatsapp", "sitio", "carrito"];

function volver(ruta: string, clave: "ok" | "error", mensaje: string): never {
  redirect(`${ruta}?${clave}=${encodeURIComponent(mensaje)}`);
}
const NO_GUARDO = () => "No pudimos guardar. Volvé a intentarlo en unos minutos.";

// ---------------------------------------------------------------------------
// Vendedores
// ---------------------------------------------------------------------------
export async function guardarVendedor(fd: FormData) {
  const { db, user, vendedor } = await contextoVendedor("/vender/datos");
  const ruta = "/vender/datos";
  const r = leerVendedor(fd);
  if ("error" in r) volver(ruta, "error", r.error);
  const archivo = fd.get("logo");
  let logo = vendedor?.logo_url ?? null;
  if (archivo instanceof File && archivo.size) {
    logo = await subirImagen(db, user.id, "tienda-logo", archivo, { ancho: 400, alto: 400 });
    if (!logo) volver(ruta, "error", "No pudimos guardar el logo. Usá JPG, PNG o WebP de hasta 5 MB.");
  }
  const datos = { ...r.datos, logo_url: logo };
  if (vendedor) {
    const { error } = await db.from("vendedores").update(datos).eq("id", vendedor.id).select("id").single();
    if (error) volver(ruta, "error", NO_GUARDO());
    if (vendedor.logo_url && vendedor.logo_url !== logo) await borrarFotos(db, user.id, [vendedor.logo_url]);
    revalidatePath("/", "layout");
    volver(ruta, "ok", vendedor.estado === "rechazado" ? "Guardado. Volvimos a pedir la aprobación." : "Cambios guardados");
  }
  const base = slugificar(r.datos.nombre) || "tienda";
  let { error } = await db.from("vendedores").insert({ ...datos, slug: base });
  if (error?.code === "23505") ({ error } = await db.from("vendedores").insert({ ...datos, slug: `${base}-${crypto.randomUUID().slice(0, 6)}` }));
  if (error) volver(ruta, "error", error.code === "42501" ? "Por ahora no estamos sumando vendedores nuevos" : NO_GUARDO());
  revalidatePath("/", "layout");
  volver("/vender", "ok", "Tu tienda ya está creada. Mientras la revisamos, cargá tus productos.");
}

// ---------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------
export async function guardarProducto(fd: FormData) {
  const { db, user, vendedor } = await contextoConTienda("/vender/productos");
  const id = uuid.safeParse(fd.get("id")).data;
  const ruta = id ? `/vender/productos/${id}` : "/vender/productos/nuevo";
  const r = leerProducto(fd);
  if ("error" in r) volver(ruta, "error", r.error);
  const rubros = [...new Set(fd.getAll("rubro").map(String))].filter((x) => uuid.safeParse(x).success).slice(0, 20);
  if (!rubros.length) volver(ruta, "error", "Elegí al menos un rubro: así lo ve quien lo necesita");

  const { data: antes } = id ? await db.from("productos").select("fotos").eq("id", id).eq("vendedor_id", vendedor.id).maybeSingle() : { data: null };
  if (id && !antes) volver("/vender/productos", "error", "Ese producto ya no existe");
  const guardadas = (antes?.fotos ?? []) as string[], elegidas = new Set(fd.getAll("foto_actual"));
  const fotos = guardadas.filter((f) => elegidas.has(f));
  for (const archivo of fd.getAll("foto")) {
    if (!(archivo instanceof File) || !archivo.size || fotos.length >= MAX_FOTOS_PRODUCTO) continue;
    const url = await subirImagen(db, user.id, "producto", archivo, { ancho: 1400, alto: 1400, entera: true });
    if (!url) volver(ruta, "error", "No pudimos guardar una de las fotos. Usá JPG, PNG o WebP.");
    fotos.push(url);
  }
  const datos = { ...r.datos, fotos };
  const { data: p, error } = id
    ? await db.from("productos").update({ ...datos, actualizado_en: new Date().toISOString() }).eq("id", id).select("id").single()
    : await db.from("productos").insert({ ...datos, vendedor_id: vendedor.id }).select("id").single();
  if (error || !p) volver(ruta, "error", NO_GUARDO());

  // Primero se agregan y después se quitan: si algo falla, el producto no queda sin rubro.
  const { data: previos } = await db.from("productos_rubros").select("rubro_id").eq("producto_id", p.id);
  const tenia = (previos ?? []).map((x) => x.rubro_id as string);
  const nuevos = rubros.filter((x) => !tenia.includes(x)), sobran = tenia.filter((x) => !rubros.includes(x));
  const alta = nuevos.length ? await db.from("productos_rubros").insert(nuevos.map((rubro_id) => ({ producto_id: p.id, rubro_id }))) : { error: null };
  if (alta.error) volver(`/vender/productos/${p.id}`, "error", "El producto se guardó, pero no los rubros. Volvé a guardarlo.");
  if (sobran.length) await db.from("productos_rubros").delete().eq("producto_id", p.id).in("rubro_id", sobran);
  await borrarFotos(db, user.id, guardadas.filter((f) => !fotos.includes(f)));
  revalidatePath("/", "layout");
  volver("/vender/productos", "ok", vendedor.estado === "aprobado" ? "Producto guardado" : "Producto guardado. Se va a ver cuando aprobemos tu tienda.");
}

export async function borrarProducto(fd: FormData) {
  const { db, user, vendedor } = await contextoConTienda("/vender/productos");
  const { data } = await db.from("productos").delete().eq("id", String(fd.get("id"))).eq("vendedor_id", vendedor.id).select("fotos").maybeSingle();
  if (!data) volver("/vender/productos", "error", "No pudimos borrar el producto");
  await borrarFotos(db, user.id, data.fotos as string[]);
  revalidatePath("/", "layout");
  volver("/vender/productos", "ok", "Producto borrado");
}

// ---------------------------------------------------------------------------
// Quien compra
// ---------------------------------------------------------------------------
/** Suma una vista o una consulta. Con cuenta, la base cuenta una vez por persona y día. */
export async function contarProducto(id: string, tipo: TipoConteo) {
  if (!uuid.safeParse(id).success || !TIPOS.includes(tipo)) return;
  await (await crearClienteServidor()).rpc("contar_producto", { p_producto: id, p_tipo: tipo });
}

export type ProductoCarrito = Pick<ProductoTarjeta, "id" | "nombre" | "precio_centavos" | "moneda" | "disponible"> & { foto: string | null; vendedor: { slug: string; nombre: string; whatsapp: string | null; envios: string | null; pago: boolean } };
/** Datos y precios de hoy de lo que hay en el carrito. Lo que ya no está a la venta no vuelve. */
export async function productosCarrito(ids: string[]): Promise<ProductoCarrito[]> {
  const validos = z.array(uuid).max(MAX_CARRITO).safeParse(ids).data;
  if (!validos?.length) return [];
  const { data, error } = await (await crearClienteServidor()).from("productos").select("id, nombre, precio_centavos, moneda, disponible, fotos, vendedor_id, vendedores!inner(slug, nombre, whatsapp, envios, estado)")
    .in("id", validos).eq("publicado", true).eq("oculto", false).eq("vendedores.estado", "aprobado");
  if (error) throw new Error("No pudimos cargar el carrito");
  const filas = data as unknown as (Omit<ProductoCarrito, "foto" | "vendedor"> & { fotos: string[]; vendedor_id: string; vendedores: Omit<ProductoCarrito["vendedor"], "pago"> })[];
  const conPago = await tiendasConPago(filas.map((p) => p.vendedor_id));
  return filas.map(({ fotos, vendedor_id, vendedores: v, ...p }) => ({ ...p, precio_centavos: Number(p.precio_centavos), foto: fotos[0] ?? null, vendedor: { slug: v.slug, nombre: v.nombre, whatsapp: v.whatsapp, envios: v.envios, pago: conPago.has(vendedor_id) } }));
}

/** Para elegir un producto de la tienda al escribir una receta. */
export async function sugerirProductos(texto: string): Promise<{ id: string; nombre: string; marca: string | null }[]> {
  if (typeof texto !== "string" || texto.trim().length < 3) return [];
  return (await buscarProductos({ q: texto, limite: 3 })).map((p) => ({ id: p.id, nombre: p.nombre, marca: p.marca }));
}

/** De los productos enlazados en una receta, cuáles siguen a la venta. */
export async function siguenEnTienda(ids: string[]): Promise<string[]> {
  return (await productosCarrito(ids)).map((p) => p.id);
}

// ---------------------------------------------------------------------------
// Administración: la base rechaza a quien no administra
// ---------------------------------------------------------------------------
const ADMIN = "/admin/tienda";
export async function resolverVendedor(fd: FormData) {
  const { error } = await (await crearClienteServidor()).rpc("resolver_vendedor", { p_vendedor: String(fd.get("id")), p_estado: String(fd.get("estado")), p_motivo: String(fd.get("motivo") ?? "").slice(0, 300) });
  if (error) volver(ADMIN, "error", error.message);
  revalidatePath("/", "layout");
  volver(ADMIN, "ok", "Listo, el vendedor ya lo ve en su panel");
}

export async function moderarProducto(fd: FormData) {
  const { error } = await (await crearClienteServidor()).rpc("moderar_producto", { p_producto: String(fd.get("id")), p_oculto: fd.get("oculto") === "1" });
  if (error) volver(ADMIN, "error", error.message);
  revalidatePath("/", "layout");
  volver(ADMIN, "ok", fd.get("oculto") === "1" ? "Producto oculto" : "Producto visible");
}

/** Abrirla al público es una decisión de administración: pide cobros reales y una tienda lista. */
export async function cambiarCompraDirecta(fd: FormData) {
  const modo = z.enum(["apagada", "prueba", "abierta"]).safeParse(fd.get("modo")).data;
  if (!modo) volver(ADMIN, "error", "Elegí una opción");
  if (modo === "abierta" && cobrosDePrueba) volver(ADMIN, "error", "Mercado Pago está en modo de prueba. Primero hay que cargar las credenciales reales.");
  if (modo === "abierta" && !(await empresaCargada())) volver(ADMIN, "error", "Primero cargá los datos de la empresa, en Empresa.");
  const { data, error } = await (await crearClienteServidor()).from("tienda_config").update({ compra_directa: modo }).eq("id", true).select("id").maybeSingle();
  if (error || !data) volver(ADMIN, "error", NO_GUARDO());
  revalidatePath("/", "layout");
  volver(ADMIN, "ok", modo === "abierta" ? "Listo: ya se puede pagar en PulsoLook" : modo === "prueba" ? "En prueba: solo administración puede comprar" : "La compra directa quedó apagada");
}

export async function guardarReglasTienda(fd: FormData) {
  const pct = z.coerce.number().min(0).max(50).safeParse(String(fd.get("comision") ?? "").replace(",", ".") || NaN);
  if (!pct.success) volver(ADMIN, "error", "La comisión va de 0 a 50 %");
  const { data, error } = await (await crearClienteServidor()).from("tienda_config")
    .update({ comision_bps: Math.round(pct.data * 100), mostrar_comision: fd.get("mostrar") === "on", recibe_vendedores: fd.get("recibe") === "on" }).eq("id", true).select("id").maybeSingle();
  if (error || !data) volver(ADMIN, "error", "No pudimos guardar los cambios");
  revalidatePath("/", "layout");
  volver(ADMIN, "ok", "Cambios guardados");
}

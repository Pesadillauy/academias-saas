import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { mezclar } from "@/dominio/gustos";
import type { EntregaTienda } from "@/dominio/pedidos";
import type { EstadoVendedor, Producto, Vendedor } from "@/dominio/tienda";
import { misGustos } from "@/lib/gustos";
import { cobrosDePrueba } from "@/lib/env";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export interface ProductoTarjeta extends Producto {
  vendedores: Pick<Vendedor, "slug" | "nombre" | "whatsapp" | "sitio" | "envios" | "ciudad" | "logo_url" | "descripcion"> & { estado: EstadoVendedor; perfil_id: string };
  productos_rubros: { rubros: { id: string; slug: string; nombre: string } | null }[];
}
const SELECT = "*, vendedores!inner(slug, nombre, whatsapp, sitio, envios, ciudad, logo_url, descripcion, estado, perfil_id), productos_rubros(rubros(id, slug, nombre))";

/** null si todavía no se aplicó la migración 0055. */
export const reglasTienda = cache(async (): Promise<{ recibe_vendedores: boolean; comision_bps: number | null } | null> => {
  const { data } = await (await crearClienteServidor()).rpc("reglas_tienda").maybeSingle();
  return data as { recibe_vendedores: boolean; comision_bps: number | null } | null;
});

/** Si quien mira puede pagar en PulsoLook: todos cuando está abierta, solo administración mientras se prueba. */
export const compraDirecta = cache(async (): Promise<boolean> => (await (await crearClienteServidor()).rpc("compra_directa")).data === true);

export interface TiendaConPago extends EntregaTienda { vendedor_id: string; razon_social: string; rut: string; domicilio: string; correo: string }
/** De estas tiendas, las que ya pueden cobrar acá. */
export async function tiendasConPago(ids: string[]): Promise<Map<string, TiendaConPago>> {
  if (!ids.length) return new Map();
  const { data } = await (await crearClienteServidor()).rpc("tiendas_con_pago", { p_vendedores: [...new Set(ids)] });
  // Una cuenta conectada en modo de prueba no sirve para cobrar de verdad, ni al revés.
  return new Map(((data ?? []) as (TiendaConPago & { prueba: boolean })[]).filter((t) => t.prueba === cobrosDePrueba).map((t) => [t.vendedor_id, t]));
}

export interface FiltrosTienda { rubro?: string; q?: string; vendedor?: string; limite?: number; excluir?: string }

/** Lo que se ve en la vidriera. Sin filtros van primero los rubros que le interesan a quien mira. */
export async function buscarProductos(f: FiltrosTienda = {}): Promise<ProductoTarjeta[]> {
  const db = await crearClienteServidor();
  // Quien vende o administra puede leer productos sin aprobar: acá se piden solo los que ve todo el mundo.
  let q = db.from("productos").select(f.rubro ? SELECT + ", filtro:productos_rubros!inner(rubros!inner(slug))" : SELECT)
    .eq("publicado", true).eq("oculto", false).eq("vendedores.estado", "aprobado");
  if (f.rubro) q = q.eq("filtro.rubros.slug", f.rubro);
  if (f.vendedor) q = q.eq("vendedor_id", f.vendedor);
  if (f.excluir) q = q.neq("id", f.excluir);
  const busca = f.q?.replace(/["\\%_,()]/g, " ").trim().slice(0, 60);
  if (busca) q = q.or(`nombre.ilike."%${busca}%",marca.ilike."%${busca}%",descripcion.ilike."%${busca}%"`);
  const limite = f.limite ?? 48;
  const gustos = f.rubro || busca || f.vendedor ? [] : await misGustos();
  const { data } = await q.order("disponible", { ascending: false }).order("creado_en", { ascending: false }).limit(gustos.length ? 200 : limite);
  const lista = (data ?? []) as unknown as ProductoTarjeta[];
  return gustos.length ? mezclar(lista, (p) => p.productos_rubros.some((r) => gustos.includes(r.rubros?.slug ?? ""))).slice(0, limite) : lista;
}

/** También devuelve los que no están a la vista si quien consulta los vende o administra. */
export const obtenerProducto = cache(async (id: string): Promise<ProductoTarjeta | null> => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await (await crearClienteServidor()).from("productos").select(SELECT).eq("id", id).maybeSingle();
  return data as unknown as ProductoTarjeta | null;
});

export const obtenerVendedor = cache(async (slug: string): Promise<Vendedor | null> => {
  const { data } = await (await crearClienteServidor()).from("vendedores").select("*").eq("slug", slug).maybeSingle();
  return data as Vendedor | null;
});

/** Cuenta conectada y su tienda, si ya la creó. Redirige si no ingresó. */
export async function contextoVendedor(siguiente = "/vender") {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/ingresar?siguiente=${encodeURIComponent(siguiente)}`);
  const { data } = await db.from("vendedores").select("*").eq("perfil_id", user.id).maybeSingle();
  return { db, user, vendedor: data as Vendedor | null };
}

export async function contextoConTienda(siguiente?: string) {
  const c = await contextoVendedor(siguiente);
  if (!c.vendedor) redirect("/vender/datos");
  return { ...c, vendedor: c.vendedor };
}

export interface Resultado { producto_id: string; vistas: number; whatsapp: number; sitio: number; carrito: number }
/** Últimos 30 días. Cada vendedor ve lo suyo; administración, todo. */
export async function resultadosTienda(): Promise<Map<string, Resultado>> {
  const { data } = await (await crearClienteServidor()).rpc("resultados_tienda");
  return new Map(((data ?? []) as Resultado[]).map((r) => [r.producto_id, r]));
}
export const sumarResultados = (rs: Iterable<Resultado>) => {
  const t = { vistas: 0, whatsapp: 0, sitio: 0, carrito: 0 };
  for (const r of rs) { t.vistas += Number(r.vistas); t.whatsapp += Number(r.whatsapp); t.sitio += Number(r.sitio); t.carrito += Number(r.carrito); }
  return t;
};

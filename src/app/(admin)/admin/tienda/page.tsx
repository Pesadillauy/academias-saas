import Link from "next/link";
import { adaptadorCobros } from "@/adaptadores/cobros";
import { devolverComoAdmin } from "@/acciones/pedidos";
import { cambiarCompraDirecta, guardarReglasTienda, moderarProducto, resolverVendedor } from "@/acciones/tienda";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { LogoTienda } from "@/componentes/tienda/Vendedor";
import { Boton, Campo, Encabezado, Etiqueta, Input, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { importe } from "@/dominio/local";
import { fechaCorta } from "@/dominio/fecha";
import { cuenta, porcentaje, repartoVenta, type Producto, type Vendedor } from "@/dominio/tienda";
import { cobrosDePrueba } from "@/lib/env";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { resultadosTienda, sumarResultados } from "@/lib/tienda";

export const metadata = { title: "Tienda" };

type Fila = Vendedor & { perfil_id: string; creado_en: string; perfiles: { nombre: string } | null; productos: Pick<Producto, "id" | "nombre" | "precio_centavos" | "moneda" | "publicado" | "oculto">[] };
interface Comision { vendedor_id: string; nombre: string; razon_social: string | null; rut: string | null; domicilio: string | null; moneda: string; ventas: number; vendido_centavos: number; comision_centavos: number }
interface Devolucion { id: string; numero: number; total_centavos: number; moneda: string; devolucion_en: string; vendedores: { nombre: string } }
const MODOS = [["apagada", "Apagada", "Nadie puede pagar acá. La compra se cierra con cada vendedor."], ["prueba", "En prueba", "Solo administración ve el botón y puede comprar."], ["abierta", "Abierta", "Cualquiera puede comprar en las tiendas que conectaron su cuenta."]] as const;
/** Los últimos doce meses de Uruguay, el actual primero. */
function meses(ahora: Date) {
  const [a, m] = ahora.toLocaleDateString("en-CA", { timeZone: "America/Montevideo" }).split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(a, m - 1 - i, 1)).toISOString().slice(0, 7));
}
const nombreMes = (mes: string) => new Date(`${mes}-01T12:00:00Z`).toLocaleDateString("es-UY", { month: "long", year: "numeric", timeZone: "UTC" });
const ORDEN = { pendiente: 0, aprobado: 1, suspendido: 2, rechazado: 3 };
const ETIQUETA = { pendiente: ["ambar", "Por revisar"], aprobado: ["verde", "A la vista"], suspendido: ["rojo", "Suspendido"], rechazado: ["stone", "Le pedimos cambios"] } as const;

function Decision({ id, estado, texto }: { id: string; estado: "rechazado" | "suspendido"; texto: string }) {
  return (
    <details className="text-sm">
      <summary className="boton-2 cursor-pointer list-none">{texto}</summary>
      <form action={resolverVendedor} className="mt-3 flex flex-wrap items-end gap-3">
        <input type="hidden" name="id" value={id} /><input type="hidden" name="estado" value={estado} />
        <Campo etiqueta="Motivo, lo lee el vendedor"><Input name="motivo" required maxLength={300} /></Campo>
        <BotonEnvio variante="secundario" textoCargando="…">Confirmar</BotonEnvio>
      </form>
    </details>
  );
}

export default async function TiendaAdmin({ searchParams }: PageProps<"/admin/tienda">) {
  const sp = await searchParams, db = await crearClienteServidor(), lista = meses(new Date()), mes = lista.find((m) => m === sp.mes) ?? lista[0];
  const [{ data: reglas }, { data }, resultados, { data: porMes }, { data: devoluciones }] = await Promise.all([
    db.from("tienda_config").select("comision_bps, mostrar_comision, recibe_vendedores, compra_directa").maybeSingle(),
    db.from("vendedores").select("*, perfiles(nombre), productos(id, nombre, precio_centavos, moneda, publicado, oculto)").order("creado_en", { ascending: false }),
    resultadosTienda(),
    db.rpc("comisiones_tienda", { p_desde: `${mes}-01` }),
    db.from("pedidos").select("id, numero, total_centavos, moneda, devolucion_en, vendedores(nombre)").eq("estado", "devolucion").order("devolucion_en").returns<Devolucion[]>(),
  ]);
  if (!reglas) return <><Encabezado titulo="Tienda" /><Vacio titulo="Faltan aplicar las migraciones 0055 y 0065 en Supabase" /></>;
  const comisiones = (porMes ?? []) as Comision[];
  const vendedores = ((data ?? []) as unknown as Fila[]).sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado]);
  const total = sumarResultados(resultados.values()), ejemplo = repartoVenta(200000, reglas.comision_bps);
  return (
    <>
      <Encabezado titulo="Tienda" subtitulo="Aprobá cada marca antes de que se vea. Acá ves las consultas que generaste y lo que se paga adentro." accion={<Link className="boton-2" href="/tienda">Ver la tienda</Link>} />
      <Avisos sp={sp} />
      <div className="numeros">
        <div><strong>{total.vistas}</strong>Vistas en 30 días</div>
        <div><strong>{total.whatsapp}</strong>Consultas por WhatsApp</div>
        <div><strong>{total.sitio}</strong>Visitas a sus páginas</div>
        <div><strong>{total.carrito}</strong>Agregados al carrito</div>
      </div>

      <h2 className="mb-3 mt-10 font-semibold">Vendedores ({vendedores.length})</h2>
      <div className="space-y-3">
        {!vendedores.length && <Vacio titulo="Todavía no hay vendedores" texto="Compartiles la página Vender en PulsoLook. Cuando alguien cree su tienda, aparece acá para que la apruebes." accion={<Link className="boton-2" href="/vender">Ver esa página</Link>} />}
        {vendedores.map((v) => {
          const r = sumarResultados(v.productos.flatMap((p) => resultados.get(p.id) ?? []));
          return (
            <Tarjeta key={v.id} className="space-y-4 p-5">
              <div className="flex flex-wrap items-start gap-4">
                <LogoTienda nombre={v.nombre} url={v.logo_url} />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="break-words text-base font-semibold"><Link href={`/tienda/marca/${v.slug}`} className="hover:underline">{v.nombre}</Link> <Etiqueta color={ETIQUETA[v.estado][0]}>{ETIQUETA[v.estado][1]}</Etiqueta></p>
                  <p className="text-suave">De {v.perfiles?.nombre || "un miembro"}{v.ciudad && ` · ${v.ciudad}`}{v.whatsapp && ` · +${v.whatsapp}`}{v.sitio && <> · <a className="underline" href={v.sitio} target="_blank" rel="noopener noreferrer">{URL.parse(v.sitio)?.hostname}</a></>}</p>
                  {v.descripcion && <p className="mt-2 break-words">{v.descripcion}</p>}
                  {v.motivo && <p className="mt-2 text-suave">Motivo: {v.motivo}</p>}
                  <p className="mt-2">{cuenta(r.vistas, "vista")} · {cuenta(r.whatsapp + r.sitio, "consulta")} · {r.carrito} al carrito</p>
                </div>
              </div>
              <div className="flex flex-wrap items-start gap-3">
                {v.estado !== "aprobado" && <form action={resolverVendedor}><input type="hidden" name="id" value={v.id} /><input type="hidden" name="estado" value="aprobado" /><BotonEnvio textoCargando="…">{v.estado === "suspendido" ? "Volver a mostrar" : "Aprobar"}</BotonEnvio></form>}
                {v.estado === "pendiente" && <Decision id={v.id} estado="rechazado" texto="Pedir cambios" />}
                {v.estado === "aprobado" && <Decision id={v.id} estado="suspendido" texto="Suspender" />}
              </div>
              {v.productos.length > 0 && (
                <details className="text-sm" open={v.estado === "pendiente"}>
                  <summary className="min-h-11 cursor-pointer text-suave">{cuenta(v.productos.length, "producto")}</summary>
                  {v.productos.map((p) => (
                    <div key={p.id} className="fila">
                      <span><Link className="hover:underline" href={`/tienda/producto/${p.id}`}>{p.nombre}</Link>{!p.publicado && " · sin publicar"}</span>
                      <strong>{importe({ centavos: Number(p.precio_centavos), moneda: p.moneda })}</strong>
                      <form action={moderarProducto}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="oculto" value={p.oculto ? "0" : "1"} /><BotonEnvio variante="fantasma" textoCargando="…">{p.oculto ? "Mostrar" : "Ocultar"}</BotonEnvio></form>
                    </div>
                  ))}
                </details>
              )}
            </Tarjeta>
          );
        })}
      </div>

      <h2 id="pedidos" className="mb-3 mt-10 font-semibold">Comisiones por mes</h2>
      <Tarjeta className="p-5">
        <form className="mb-4 flex flex-wrap items-end gap-3"><Campo etiqueta="Mes"><Selector name="mes" defaultValue={mes}>{lista.map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}</Selector></Campo><Boton variante="secundario">Ver</Boton></form>
        {comisiones.length ? comisiones.map((c) => (
          <div key={c.vendedor_id + c.moneda} className="fila py-2">
            <span><strong>{c.nombre}</strong><br />{c.razon_social ? `${c.razon_social} · RUT ${c.rut} · ${c.domicilio}` : "Sin datos fiscales"}<br />{cuenta(Number(c.ventas), "venta")} · {importe({ centavos: Number(c.vendido_centavos), moneda: c.moneda })} en productos</span>
            <strong>{importe({ centavos: Number(c.comision_centavos), moneda: c.moneda })}</strong>
          </div>
        )) : <p className="text-sm text-suave">Ese mes no hubo ventas pagadas en PulsoLook.</p>}
        <p className="mt-4 text-sm text-suave">Es lo que hay que facturarle a cada vendedor, con IVA incluido. Lo devuelto ya está restado en el mes de la devolución. Mercado Pago ya te lo acreditó en cada venta.</p>
      </Tarjeta>
      {!!devoluciones?.length && <>
        <h2 className="mb-3 mt-10 font-semibold">Devoluciones en curso ({devoluciones.length})</h2>
        <Tarjeta className="px-5 py-2">{devoluciones.map((d) => (
          <div key={d.id} className="fila py-2"><span>Pedido {d.numero} · {d.vendedores.nombre} · desde el {fechaCorta(d.devolucion_en)}</span><strong>{importe({ centavos: Number(d.total_centavos), moneda: d.moneda })}</strong>
            <details><summary className="boton-2 cursor-pointer list-none">Devolver</summary><form action={devolverComoAdmin} className="mt-2"><input type="hidden" name="id" value={d.id} /><BotonEnvio variante="peligro" textoCargando="…">Confirmar</BotonEnvio></form></details>
          </div>
        ))}</Tarjeta>
        <p className="mt-2 text-sm text-suave">Lo devuelve el vendedor cuando recibe el producto. Si pasa una semana y no lo hizo, lo podés devolver vos: sale de la cuenta del vendedor.</p>
      </>}

      <h2 className="mb-3 mt-10 font-semibold">Pago adentro de PulsoLook</h2>
      <Tarjeta className="mb-4 p-5">
        <form action={cambiarCompraDirecta} className="tienda space-y-4">
          <div className="opciones-entrega">{MODOS.map(([v, t, d]) => <label key={v}><input type="radio" name="modo" value={v} defaultChecked={reglas.compra_directa === v} disabled={v === "abierta" && cobrosDePrueba} /><span><strong>{t}</strong>{d}</span></label>)}</div>
          {!adaptadorCobros().listo && <p className="text-sm text-suave">Falta cargar en Railway los datos de la aplicación de Mercado Pago. Los pasos están en docs/11-tienda-cobros.md.</p>}
          {cobrosDePrueba && <p className="text-sm text-suave">Mercado Pago está en modo de prueba, por eso todavía no se puede abrir.</p>}
          <BotonEnvio>Guardar</BotonEnvio>
        </form>
      </Tarjeta>
      <Tarjeta className="p-5">
        <p className="mb-5 text-sm text-suave">La comisión se cobra solo sobre lo que se pague adentro de PulsoLook. Con {porcentaje(reglas.comision_bps)}, de una venta de {importe({ centavos: 200000, moneda: "UYU" })} te quedan {importe({ centavos: ejemplo.comision, moneda: "UYU" })}.</p>
        <form action={guardarReglasTienda} className="grid gap-4">
          <div className="max-w-60"><Campo etiqueta="Comisión por venta (%)"><Input name="comision" inputMode="decimal" required defaultValue={String(reglas.comision_bps / 100).replace(".", ",")} /></Campo></div>
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium"><input type="checkbox" name="mostrar" defaultChecked={reglas.mostrar_comision} className="size-5 flex-none accent-electrico" />Mostrarles el porcentaje a los vendedores</label>
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium"><input type="checkbox" name="recibe" defaultChecked={reglas.recibe_vendedores} className="size-5 flex-none accent-electrico" />Recibir vendedores nuevos</label>
          <div><BotonEnvio>Guardar</BotonEnvio></div>
        </form>
      </Tarjeta>
    </>
  );
}

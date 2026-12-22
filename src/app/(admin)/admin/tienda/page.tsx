import Link from "next/link";
import { guardarReglasTienda, moderarProducto, resolverVendedor } from "@/acciones/tienda";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { LogoTienda, Pronto } from "@/componentes/tienda/Vendedor";
import { Campo, Encabezado, Etiqueta, Input, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { importe } from "@/dominio/local";
import { cuenta, porcentaje, repartoVenta, type Producto, type Vendedor } from "@/dominio/tienda";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { resultadosTienda, sumarResultados } from "@/lib/tienda";

export const metadata = { title: "Tienda" };

type Fila = Vendedor & { perfil_id: string; creado_en: string; perfiles: { nombre: string } | null; productos: Pick<Producto, "id" | "nombre" | "precio_centavos" | "moneda" | "publicado" | "oculto">[] };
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
  const sp = await searchParams, db = await crearClienteServidor();
  const [{ data: reglas }, { data }, resultados] = await Promise.all([
    db.from("tienda_config").select("comision_bps, mostrar_comision, recibe_vendedores").maybeSingle(),
    db.from("vendedores").select("*, perfiles(nombre), productos(id, nombre, precio_centavos, moneda, publicado, oculto)").order("creado_en", { ascending: false }),
    resultadosTienda(),
  ]);
  if (!reglas) return <><Encabezado titulo="Tienda" /><Vacio titulo="Falta aplicar la migración 0055 en Supabase" /></>;
  const vendedores = ((data ?? []) as unknown as Fila[]).sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado]);
  const total = sumarResultados(resultados.values()), ejemplo = repartoVenta(200000, reglas.comision_bps);
  return (
    <>
      <Encabezado titulo="Tienda" subtitulo="Aprobá cada marca antes de que se vea. Hoy la compra se cierra con el vendedor y acá ves cuántas consultas le generaste." accion={<Link className="boton-2" href="/tienda">Ver la tienda</Link>} />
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

      <h2 className="mb-3 mt-10 flex flex-wrap items-center gap-3 font-semibold">Compra directa y comisión <Pronto /></h2>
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

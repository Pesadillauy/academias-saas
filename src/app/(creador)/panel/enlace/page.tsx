import Link from "@/componentes/ui/Enlace";
import { guardarDescuentoEnlace } from "@/acciones/origen";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";
import { CompartirEnlace } from "@/componentes/invitar/CompartirEnlace";
import { Campo, Encabezado, Etiqueta, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";
import { bpsPorEnlace, conDescuento, DESCUENTOS, type Origen } from "@/dominio/origen";
import { porcentajeComision } from "@/dominio/planes/limites";
import { cobrosDePrueba, env } from "@/lib/env";
import { reglasOrigen } from "@/lib/origen";
import { urlSitio } from "@/lib/rutas";

export const metadata = { title: "Tu enlace" };

interface Venta { orden_id: string; transaccion_id: string; creado: string; alumno: string | null; producto: string; origen: Origen | null; detalle: string | null; llego: string | null; comision_bps: number | null; descuento_centavos: number; moneda: string; bruto_centavos: number; neto_centavos: number; devuelta: boolean }

const cuando = (f: string) => new Date(f).toLocaleString("es-UY", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Montevideo" });
const COLOR = { docente: "verde", publicidad: "azul", pulsolook: "stone" } as const;

export default async function TuEnlace({ searchParams }: PageProps<"/panel/enlace">) {
  const sp = await searchParams;
  const { supabase, academia, academias } = await contextoConAcademia(primerValor(sp.academia));
  const titulo = <Encabezado titulo="Tu enlace" subtitulo="Compartilo con tus alumnos: pagan menos, y la comisión que pagás vos también baja." />;
  if (academia.rol !== "propietario") return <>{titulo}<Vacio titulo="Solo lo ve quien es propietario de la academia" /></>;
  const [reglas, { data: ac }, { data: cs }, { data: vs }, { data: rs }] = await Promise.all([
    reglasOrigen(),
    supabase.from("academias").select("descuento_enlace").eq("id", academia.id).single(),
    supabase.from("cursos").select("id, slug, titulo").eq("academia_id", academia.id).eq("estado", "publicado").order("titulo"),
    supabase.rpc("ventas_con_origen", { p_academia: academia.id }),
    supabase.rpc("resumen_enlace", { p_academia: academia.id }),
  ]);
  if (!reglas) return <>{titulo}<Vacio titulo="Tu enlace todavía no está disponible" texto="Estamos terminando de activarlo." /></>;
  const ventas = (vs ?? []) as Venta[];
  const resumen = (rs as { abrieron: number; ingresaron: number }[] | null)?.[0];
  const descuento = Number(ac?.descuento_enlace ?? 0);
  const url = (curso?: string) => urlSitio(`/con/${academia.slug}${curso ? `/${curso}` : ""}`, env.NEXT_PUBLIC_SITIO_URL);
  const texto = descuento
    ? `Aprendé con ${academia.nombre} en PulsoLook. Con este enlace tenés ${descuento} % de descuento en mis cursos: ${url()}`
    : `Aprendé con ${academia.nombre} en PulsoLook: ${url()}`;
  const pct = (bps: number) => porcentajeComision({ comision_bps: bps });
  const queda = (rebaja: number, bps: number) => formatearMonto({ centavos: Math.round((conDescuento(200000, rebaja) * (10000 - bps)) / 10000), moneda: "UYU" });
  const nombreOrigen = (v: Venta) => (v.origen === "docente" ? "Por tu enlace" : v.origen === "publicidad" ? "Por publicidad de PulsoLook" : "Encontró tu curso en PulsoLook");
  const prueba = (v: Venta) => {
    if (!v.llego) return "No abrió tu enlace ni una publicidad antes de comprar.";
    return v.origen === "docente" ? `Abrió tu enlace el ${cuando(v.llego)}.` : `Tocó el anuncio “${v.detalle ?? ""}” el ${cuando(v.llego)}.`;
  };

  return (
    <>
      {titulo}
      <Avisos sp={sp} />
      {academias.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {academias.map((a) => <Link key={a.id} href={`/panel/enlace?academia=${a.id}`} aria-current={a.id === academia.id ? "page" : undefined} className={`rounded-full border px-3 py-1 text-sm ${a.id === academia.id ? "border-primario bg-primario text-sobre-primario" : "border-borde"}`}>{a.nombre}</Link>)}
        </div>
      )}
      <CompartirEnlace url={url()} texto={texto} />
      {resumen && <p className="mt-3 text-sm text-suave">Últimos 30 días · Aperturas: {resumen.abrieron} · Entraron con su cuenta: {resumen.ingresaron}</p>}

      {(cs?.length ?? 0) > 0 && (
        <details className="mt-3 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center underline">Enlace directo a cada curso</summary>
          <ul className="divide-y divide-borde rounded-xl border border-borde bg-tarjeta">
            {cs!.map((c) => <li key={c.id} className="p-4"><p className="font-medium">{c.titulo}</p><p className="mt-1 select-all text-suave [overflow-wrap:anywhere]">{url(c.slug)}</p></li>)}
          </ul>
        </details>
      )}

      <Tarjeta className="mt-6 p-5">
        <form action={guardarDescuentoEnlace} className="grid items-end gap-4 sm:grid-cols-[1fr_auto]">
          <input type="hidden" name="academia" value={academia.id} />
          <Campo etiqueta="Descuento para quien llega con tu enlace" ayuda="Se resta del precio de tus cursos y sale de tu parte. La comisión se calcula sobre lo que paga el alumno.">
            <Selector name="descuento" defaultValue={descuento}>{DESCUENTOS.map((d) => <option key={d} value={d}>{d ? `${d} %` : "Sin descuento"}</option>)}</Selector>
          </Campo>
          <BotonEnvio textoCargando="Guardando…">Guardar</BotonEnvio>
        </form>
        <p className="mt-4 text-sm text-suave">De un curso de $ 2.000 te quedan {queda(descuento, bpsPorEnlace(academia.plan.comision_bps, reglas))} si el alumno llega por tu enlace y {queda(0, academia.plan.comision_bps)} si te encuentra solo, antes del costo del medio de pago.</p>
      </Tarjeta>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">Qué comisión paga cada venta</h2>
        <dl className="divide-y divide-borde rounded-xl border border-borde bg-tarjeta text-sm">
          {([
            ["El alumno llegó por tu enlace", bpsPorEnlace(academia.plan.comision_bps, reglas), "Queda como alumno tuyo: también en sus próximas compras en tu academia."],
            ["Encontró tu curso en PulsoLook por su cuenta", academia.plan.comision_bps, `Es la comisión de tu plan (${academia.plan.nombre}).`],
            ["Lo trajimos con publicidad que pagamos nosotros", reglas.publicidad_bps, `Solo si tocó un anuncio nuestro en los ${reglas.dias} días anteriores a la compra y no era alumno tuyo.`],
          ] as const).map(([t, bps, x]) => (
            <div key={t} className="flex items-start justify-between gap-4 p-4">
              <dt><span className="font-medium">{t}</span><span className="mt-0.5 block text-suave">{x}</span></dt>
              <dd className="flex-none font-semibold tabular-nums">{pct(bps)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-suave">Si abrió los dos, cuenta el primero. La publicidad que pagás vos en PulsoLook no cambia tu comisión.</p>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">De dónde vino cada alumno</h2>
        {cobrosDePrueba && <p className="mb-3 text-sm text-suave">Modo de prueba: las ventas son simuladas.</p>}
        {!ventas.length ? <Vacio titulo="Todavía no hay ventas" texto="Acá vas a ver, venta por venta, cómo llegó el alumno, qué día y qué comisión se cobró." /> : (
          <ul className="divide-y divide-borde rounded-xl border border-borde bg-tarjeta text-sm">
            {ventas.map((v) => (
              <li key={v.transaccion_id} className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <p className="min-w-0 font-medium">{v.alumno || "Alumno"} <span className="font-normal text-suave">· {v.producto}</span></p>
                  <p className="flex-none font-medium tabular-nums">{formatearMonto({ centavos: Number(v.neto_centavos), moneda: v.moneda })}</p>
                </div>
                <p className="mt-2 flex flex-wrap gap-2">
                  {v.origen && <Etiqueta color={COLOR[v.origen]}>{nombreOrigen(v)}</Etiqueta>}
                  {v.comision_bps != null && <Etiqueta>Comisión {pct(v.comision_bps)}</Etiqueta>}
                  {v.devuelta && <Etiqueta color="rojo">Devuelta</Etiqueta>}
                </p>
                <p className="mt-2 text-suave">{v.origen && `${prueba(v)} `}Compró el {cuando(v.creado)} y pagó {formatearMonto({ centavos: Number(v.bruto_centavos), moneda: v.moneda })}{Number(v.descuento_centavos) > 0 && `, con ${formatearMonto({ centavos: Number(v.descuento_centavos), moneda: v.moneda })} de descuento`}.</p>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-suave">¿Ese alumno era tuyo y no figura así? <Link className="underline" href="/ayuda">Escribinos</Link> y revisamos el registro.</p>
      </section>
    </>
  );
}

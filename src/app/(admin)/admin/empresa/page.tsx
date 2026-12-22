import { guardarEmpresa } from "@/acciones/empresa";
import { adaptadorCobros } from "@/adaptadores/cobros";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Boton, Campo, Encabezado, Input, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { comprobante, CONCEPTOS, planilla, totalesFacturas, type Concepto, type Factura } from "@/dominio/empresa";
import { fechaCorta, nombreMes, ultimosMeses } from "@/dominio/fecha";
import { importe } from "@/dominio/local";
import { cuenta } from "@/dominio/tienda";
import { empresaCargada } from "@/lib/contacto";
import { cobrosDePrueba } from "@/lib/env";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Empresa" };

export default async function EmpresaAdmin({ searchParams }: PageProps<"/admin/empresa">) {
  const sp = await searchParams, db = await crearClienteServidor(), meses = ultimosMeses(new Date()), mes = meses.find((m) => m === sp.mes) ?? meses[0];
  const [e, { data, error }] = await Promise.all([empresaCargada(), db.rpc("facturacion", { p_mes: `${mes}-01` })]);
  if (error) return <><Encabezado titulo="Empresa" /><Vacio titulo="Falta aplicar la migración 0075 en Supabase" /></>;
  const filas = (data ?? []) as Factura[], aEmitir = filas.filter((f) => comprobante(f));
  const pasos: [boolean, string, string][] = [
    [Boolean(e), "Datos de la empresa", "Salen en los textos legales. Sin ellos no se puede cobrar de verdad."],
    [Boolean(e?.factura_desde), "Fecha desde la que facturás", "Deja afuera de la lista todo lo que fue prueba."],
    [adaptadorCobros().listo && !cobrosDePrueba, "Mercado Pago real para la tienda", "Se carga en Railway con los datos de la cuenta a nombre de la empresa."],
    [!cobrosDePrueba, "Mercado Pago real para cursos, planes y publicidad", "Hoy los pagos son de prueba hasta que se cargue la clave real."],
  ];
  return (
    <>
      <Encabezado titulo="Empresa" subtitulo="Los datos con los que cobra PulsoLook y lo que hay que facturar cada mes." />
      <Avisos sp={sp} />

      <h2 className="mb-3 font-semibold">Para cobrar de verdad</h2>
      <Tarjeta className="px-5 py-2">
        {pasos.map(([listo, titulo, detalle]) => <div key={titulo} className="fila py-3"><span><strong>{titulo}</strong><br />{detalle}</span><strong className={listo ? "text-suave" : ""}>{listo ? "Listo" : "Falta"}</strong></div>)}
      </Tarjeta>
      <p className="mt-2 text-sm text-suave">La inscripción en DGI y BPS y el programa de factura electrónica se contratan afuera. El orden de los trámites está en docs/14-empresa-y-facturacion.md.</p>

      <h2 className="mb-3 mt-10 font-semibold">Datos de la empresa</h2>
      <Tarjeta className="p-5">
        <form action={guardarEmpresa} className="grid max-w-xl gap-4">
          <Campo etiqueta="Nombre o razón social" ayuda="Igual que en la constancia de DGI."><Input name="razon_social" required minLength={2} maxLength={120} defaultValue={e?.razon_social} /></Campo>
          <Campo etiqueta="RUT"><Input name="rut" required inputMode="numeric" maxLength={20} defaultValue={e?.rut} /></Campo>
          <Campo etiqueta="Domicilio" ayuda="Lo puede ver cualquiera, porque la ley pide mostrarlo."><Input name="domicilio" required minLength={5} maxLength={200} defaultValue={e?.domicilio} /></Campo>
          <Campo etiqueta="Correo de contacto" ayuda="También queda a la vista."><Input name="correo" type="email" required maxLength={120} defaultValue={e?.correo} /></Campo>
          <Campo etiqueta="Facturar desde" ayuda="El primer día que se cobre de verdad. Podés dejarlo vacío y ponerlo después."><Input name="factura_desde" type="date" defaultValue={e?.factura_desde ?? ""} /></Campo>
          <div><BotonEnvio>Guardar</BotonEnvio></div>
        </form>
      </Tarjeta>

      <h2 id="facturar" className="mb-3 mt-10 font-semibold">Qué hay que facturar</h2>
      <Tarjeta className="p-5">
        <form action="#facturar" className="mb-4 flex flex-wrap items-end gap-3">
          <Campo etiqueta="Mes"><Selector name="mes" defaultValue={mes}>{meses.map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}</Selector></Campo>
          <Boton variante="secundario">Ver</Boton>
          {!!aEmitir.length && <a className="boton-2" download={`facturar-${mes}.csv`} href={`data:text/csv;charset=utf-8,${encodeURIComponent(planilla(filas))}`}>Descargar planilla</a>}
        </form>
        {!e?.factura_desde && !!aEmitir.length && <p className="mb-4 rounded-2xl border border-borde p-4 text-sm">Es un ensayo: incluye pagos de prueba. Al cargar la fecha desde la que facturás, quedan solo los reales.</p>}
        {mes === meses[0] && !!aEmitir.length && <p className="mb-4 text-sm text-suave">Este mes todavía no terminó: las comisiones pueden cambiar.</p>}
        {!aEmitir.length && <p className="text-sm text-suave">Ese mes no hay nada para facturar.</p>}
        {(Object.keys(CONCEPTOS) as Concepto[]).map((c) => {
          const grupo = aEmitir.filter((f) => f.concepto === c);
          if (!grupo.length) return null;
          return (
            <section key={c} className="mb-6">
              <div className="flex flex-wrap justify-between gap-x-4 border-b border-borde pb-2 font-semibold"><h3>{CONCEPTOS[c]}</h3><span>{totalesFacturas(grupo).map(importe).join(" + ")}</span></div>
              {grupo.map((f, i) => (
                <div key={i} className="fila py-2">
                  <span><strong>{f.receptor}</strong><br />
                    {f.razon_social ? <>{[f.razon_social, f.documento, f.domicilio].filter(Boolean).join(" · ")}<br /></> : c.startsWith("comision") && <>Sin datos fiscales: hay que pedírselos<br /></>}
                    {f.fecha ? fechaCorta(f.fecha) : `${cuenta(Number(f.operaciones), "venta")} · ${importe({ centavos: Number(f.vendido_centavos), moneda: f.moneda })} vendidos`} · {comprobante(f)}</span>
                  <strong>{importe({ centavos: Number(f.importe_centavos), moneda: f.moneda })}</strong>
                </div>
              ))}
            </section>
          );
        })}
        <p className="text-sm text-suave">Los importes son finales, con IVA incluido. De cursos, mentorías y tienda se factura solo la comisión: el resto es de quien vende. Las devoluciones de comisiones ya están restadas.</p>
      </Tarjeta>
    </>
  );
}

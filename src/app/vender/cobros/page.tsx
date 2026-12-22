import { adaptadorCobros } from "@/adaptadores/cobros";
import { conectarCobros, desconectarCobros, guardarCobro } from "@/acciones/pedidos";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Pronto } from "@/componentes/tienda/Vendedor";
import { Campo, Encabezado, Etiqueta, Input, Tarjeta } from "@/componentes/ui/basicos";
import type { EntregaTienda } from "@/dominio/pedidos";
import { porcentaje } from "@/dominio/tienda";
import { cobrosDePrueba } from "@/lib/env";
import { compraDirecta, contextoConTienda, reglasTienda } from "@/lib/tienda";

export const metadata = { title: "Cobros y entregas" };
const pesos = (c: number | null) => (c === null ? "" : String(Number(c) / 100).replace(".", ","));

export default async function Cobros({ searchParams }: PageProps<"/vender/cobros">) {
  const [sp, { db, vendedor }, reglas, directa] = await Promise.all([searchParams, contextoConTienda("/vender/cobros"), reglasTienda(), compraDirecta()]);
  const { data: c } = await db.from("vendedor_cobros").select("razon_social, rut, domicilio, correo, cuenta_externa, prueba, conectado_en").eq("vendedor_id", vendedor.id).maybeSingle();
  const e = vendedor as unknown as EntregaTienda;
  const conectada = Boolean(c?.conectado_en) && c?.prueba === cobrosDePrueba, puede = adaptadorCobros().listo && (!cobrosDePrueba || directa);
  return (
    <>
      <Encabezado titulo="Cobros y entregas" subtitulo="Para que te paguen adentro de PulsoLook. La ley pide mostrar estos datos antes de cada compra." />
      <Avisos sp={sp} />
      <form action={guardarCobro}>
        <Tarjeta className="grid gap-5 p-5 md:grid-cols-2">
          <h2 className="font-semibold md:col-span-2">1. Tu empresa</h2>
          <Campo etiqueta="Nombre o razón social"><Input name="razon_social" required minLength={2} maxLength={120} defaultValue={c?.razon_social} /></Campo>
          <Campo etiqueta="RUT" ayuda="12 números. Lo necesitás para hacerle la factura a quien te compra."><Input name="rut" required inputMode="numeric" maxLength={20} defaultValue={c?.rut} /></Campo>
          <Campo etiqueta="Domicilio"><Input name="domicilio" required minLength={5} maxLength={200} defaultValue={c?.domicilio} /></Campo>
          <Campo etiqueta="Correo para tus clientes"><Input name="correo" type="email" required maxLength={120} defaultValue={c?.correo} /></Campo>
          <h2 className="mt-3 font-semibold md:col-span-2">2. Cómo entregás</h2>
          <div className="space-y-4">
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium"><input type="checkbox" name="envia" defaultChecked={!c || e.envio_centavos !== null} className="size-5 accent-electrico" />Hago envíos a todo Uruguay</label>
            <Campo etiqueta="Costo del envío en pesos" ayuda="Uno solo para todo el pedido. Si es gratis, poné 0."><Input name="envio" inputMode="decimal" defaultValue={pesos(e.envio_centavos)} placeholder="250" /></Campo>
            <Campo etiqueta="Gratis desde (opcional)"><Input name="gratis_desde" inputMode="decimal" defaultValue={pesos(e.envio_gratis_desde)} placeholder="3000" /></Campo>
          </div>
          <div className="space-y-4">
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium"><input type="checkbox" name="retira" defaultChecked={e.retiro !== null} className="size-5 accent-electrico" />Se puede retirar</label>
            <Campo etiqueta="Dónde y en qué horario"><Input name="retiro" maxLength={200} defaultValue={e.retiro ?? ""} /></Campo>
          </div>
          <div className="md:col-span-2"><BotonEnvio>Guardar</BotonEnvio></div>
        </Tarjeta>
      </form>
      <Tarjeta className="mt-4 space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-3"><h2 className="font-semibold">3. Tu cuenta de Mercado Pago</h2>{conectada ? <Etiqueta color="verde">Conectada</Etiqueta> : !puede && <Pronto />}</div>
        <p className="text-sm text-suave">El dinero de cada venta entra directo a tu cuenta.{reglas?.comision_bps != null && ` En el mismo pago se separa la comisión de PulsoLook, ${porcentaje(reglas.comision_bps)} de los productos, con IVA incluido y sin contar el envío.`} Mercado Pago cobra aparte lo suyo.</p>
        {conectada ? (
          <><p className="text-sm">Cuenta {c?.cuenta_externa}{c?.prueba && ", en modo de prueba"}</p><form action={desconectarCobros}><BotonEnvio variante="secundario" textoCargando="…">Desconectar</BotonEnvio></form></>
        ) : puede ? (c ? <form action={conectarCobros}><BotonEnvio textoCargando="Abriendo Mercado Pago…">Conectar Mercado Pago</BotonEnvio></form> : <p className="text-sm">Primero guardá los datos de arriba.</p>)
          : <p className="text-sm">Dejá tus datos listos. Te avisamos cuando puedas conectarla.</p>}
      </Tarjeta>
    </>
  );
}

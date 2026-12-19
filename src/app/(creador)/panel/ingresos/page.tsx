import { solicitarLiquidacion } from "@/acciones/creador";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";
import { Campo, Encabezado, Etiqueta, Input, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";
import { porcentajeComision } from "@/dominio/planes/limites";

interface Tx {
  id: string; tipo: "cobro" | "reembolso" | "contracargo"; moneda: string; monto_bruto_centavos: number; comision_plataforma_centavos: number;
  comision_proveedor_centavos: number; neto_creador_centavos: number; comision_bps_aplicada: number | null; ocurrida_en: string;
}
interface Saldo { moneda: string; retenido_centavos: number; disponible_centavos: number; liquidado_centavos: number }
interface Liq { id: string; moneda: string; monto_centavos: number; estado: "solicitada" | "procesando" | "pagada" | "rechazada"; creado_en: string; pagada_en: string | null }

const $ = (c: number, m: string) => formatearMonto({ centavos: Number(c), moneda: m });
const ESTADO_LIQ = { solicitada: ["Solicitada", "azul"], procesando: ["Procesando", "ambar"], pagada: ["Pagada", "verde"], rechazada: ["Rechazada", "rojo"] } as const;

export default async function IngresosPanel({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { supabase, academia } = await contextoConAcademia(primerValor(sp.academia));
  const [{ data: tx }, { data: sal }, { data: liq }] = await Promise.all([
    supabase.from("transacciones").select("id, tipo, moneda, monto_bruto_centavos, comision_plataforma_centavos, comision_proveedor_centavos, neto_creador_centavos, comision_bps_aplicada, ocurrida_en").eq("academia_id", academia.id).order("ocurrida_en", { ascending: false }).limit(100),
    supabase.from("saldos_academia").select("moneda, retenido_centavos, disponible_centavos, liquidado_centavos").eq("academia_id", academia.id),
    supabase.from("liquidaciones").select("id, moneda, monto_centavos, estado, creado_en, pagada_en").eq("academia_id", academia.id).order("creado_en", { ascending: false }),
  ]);
  const transacciones = (tx ?? []) as Tx[];
  const saldos = (sal ?? []) as Saldo[];
  const liquidaciones = (liq ?? []) as Liq[];
  const conSaldo = saldos.filter((s) => Number(s.disponible_centavos) > 0);

  return (
    <>
      <Encabezado titulo="Ingresos" subtitulo={`Comisión actual de la plataforma: ${porcentajeComision(academia.plan)} (plan ${academia.plan.nombre})`} />
      <Avisos sp={sp} />

      <div className="grid gap-4 md:grid-cols-2">
        {saldos.length === 0 && <Vacio titulo="Sin saldo todavía" texto="Las ventas quedan retenidas 14 días y después pasan a disponibles." />}
        {saldos.map((s) => (
          <Tarjeta key={s.moneda} className="p-5">
            <p className="text-sm text-suave">Saldo en {s.moneda}</p>
            <p className="mt-1 text-2xl font-semibold">{$(s.disponible_centavos, s.moneda)} <span className="text-sm font-normal text-suave">disponible</span></p>
            <p className="mt-1 text-sm text-suave">Retenido {$(s.retenido_centavos, s.moneda)} · Liquidado {$(s.liquidado_centavos, s.moneda)}</p>
          </Tarjeta>
        ))}
      </div>

      {conSaldo.length > 0 && (
        <Tarjeta className="mt-6 p-6">
          <h2 className="mb-4 font-medium">Solicitar liquidación</h2>
          <form action={solicitarLiquidacion} className="grid gap-4 md:grid-cols-3">
            <input type="hidden" name="academia_id" value={academia.id} />
            <Campo etiqueta="Moneda">
              <Selector name="moneda">{conSaldo.map((s) => <option key={s.moneda}>{s.moneda}</option>)}</Selector>
            </Campo>
            <Campo etiqueta="Monto">
              <Input name="monto" type="number" step="0.01" min="0.01" required />
            </Campo>
            <Campo etiqueta="Cuenta de destino">
              <Input name="destino" required placeholder="Banco, cuenta o alias" />
            </Campo>
            <div className="md:col-span-3">
              <BotonEnvio textoCargando="Solicitando…">Solicitar</BotonEnvio>
            </div>
          </form>
        </Tarjeta>
      )}

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">Transacciones</h2>
        {transacciones.length === 0 ? (
          <Vacio titulo="Todavía no hay ventas" />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-borde bg-tarjeta">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-suave">
                <tr>{["Fecha", "Tipo", "Bruto", "Comisión plataforma", "Comisión pago", "Neto para vos", "%"].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-borde">
                {transacciones.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-2">{new Date(t.ocurrida_en).toLocaleDateString("es-UY")}</td>
                    <td className="px-4 py-2"><Etiqueta color={t.tipo === "cobro" ? "verde" : "rojo"}>{t.tipo === "cobro" ? "Venta" : t.tipo === "reembolso" ? "Reembolso" : "Contracargo"}</Etiqueta></td>
                    <td className="px-4 py-2">{$(t.monto_bruto_centavos, t.moneda)}</td>
                    <td className="px-4 py-2">{$(t.comision_plataforma_centavos, t.moneda)}</td>
                    <td className="px-4 py-2">{$(t.comision_proveedor_centavos, t.moneda)}</td>
                    <td className="px-4 py-2 font-medium">{$(t.neto_creador_centavos, t.moneda)}</td>
                    <td className="px-4 py-2 text-suave">{t.comision_bps_aplicada != null ? `${t.comision_bps_aplicada / 100}%` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {liquidaciones.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Liquidaciones</h2>
          <div className="divide-y divide-borde rounded-xl border border-borde bg-tarjeta">
            {liquidaciones.map((l) => (
              <div key={l.id} className="flex items-center justify-between p-4 text-sm">
                <span>{new Date(l.creado_en).toLocaleDateString("es-UY")} · {$(l.monto_centavos, l.moneda)}</span>
                <Etiqueta color={ESTADO_LIQ[l.estado][1]}>{ESTADO_LIQ[l.estado][0]}</Etiqueta>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

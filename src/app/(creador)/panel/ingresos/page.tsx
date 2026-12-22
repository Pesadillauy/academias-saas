import Link from "@/componentes/ui/Enlace";
import { agregarCuentaCobro, quitarCuentaCobro, solicitarRetiro } from "@/acciones/creador";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";
import { Campo, Encabezado, Etiqueta, Input, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";
import { ESTADO_RETIRO, evaluarRetiro, NOMBRE_TIPO_CUENTA, TIPOS_CUENTA, type Impedimento, type Retiro } from "@/dominio/retiros";
import { cobrosDePrueba } from "@/lib/env";

interface Saldo { moneda: string; retenido_centavos: number; disponible_centavos: number; liquidado_centavos: number }
interface Fila extends Retiro { id: string; pagada_en: string | null; notas: string | null; referencia_externa: string | null; comprobante_ruta: string | null; destino: { banco?: string; numero_o_alias?: string } }
interface Cuenta { id: string; titular: string; documento_fiscal: string; banco: string; tipo_cuenta: keyof typeof NOMBRE_TIPO_CUENTA; numero_o_alias: string; moneda: string; estado: "pendiente" | "verificada" | "rechazada"; motivo_rechazo: string | null }
interface Movimiento {
  id: string; tipo: "venta" | "reembolso" | "liquidacion" | "ajuste"; moneda: string; monto_centavos: number; estado: "retenido" | "disponible" | "liquidado"; disponible_desde: string; descripcion: string | null; creado_en: string;
  transacciones: { monto_bruto_centavos: number; comision_plataforma_centavos: number; comision_proveedor_centavos: number; comision_bps_aplicada: number | null } | null;
}

const $ = (c: number, m: string) => formatearMonto({ centavos: Number(c), moneda: m });
const fecha = (f: string | Date) => new Date(f).toLocaleDateString("es-UY", { timeZone: "America/Montevideo" });
const ESTADO_CUENTA = { pendiente: ["En verificación", "ambar"], verificada: ["Verificada", "verde"], rechazada: ["Rechazada", "rojo"] } as const;

function motivo(i: Impedimento, moneda: string, minimo: number, dias: number, proximo: Date | null) {
  switch (i) {
    case "deuda": return "Un reembolso posterior a un retiro dejó saldo negativo. Se compensa con tus próximas ventas.";
    case "sin_saldo": return "No tenés saldo para retirar por ahora.";
    case "minimo": return `El retiro mínimo es ${$(minimo, moneda)}.`;
    case "frecuencia": return `Tu plan permite un retiro cada ${dias} días. El próximo es desde el ${proximo ? fecha(proximo) : ""}.`;
  }
}

export default async function Billetera({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { supabase, academia } = await contextoConAcademia(primerValor(sp.academia));
  if (academia.rol !== "propietario") {
    return (<><Encabezado titulo="Billetera" /><Vacio titulo="Solo la ve quien es propietario de la academia" /></>);
  }
  const [{ data: sal }, { data: ret }, { data: cta }, { data: mov }, { data: min }, { data: ac }] = await Promise.all([
    supabase.from("saldos_academia").select("moneda, retenido_centavos, disponible_centavos, liquidado_centavos").eq("academia_id", academia.id).order("moneda"),
    supabase.from("liquidaciones").select("id, moneda, monto_centavos, estado, creado_en, pagada_en, notas, referencia_externa, comprobante_ruta, destino").eq("academia_id", academia.id).order("creado_en", { ascending: false }),
    supabase.from("cuentas_cobro").select("id, titular, documento_fiscal, banco, tipo_cuenta, numero_o_alias, moneda, estado, motivo_rechazo").eq("academia_id", academia.id).eq("activa", true).order("creado_en"),
    supabase.from("movimientos_saldo").select("id, tipo, moneda, monto_centavos, estado, disponible_desde, descripcion, creado_en, transacciones(monto_bruto_centavos, comision_plataforma_centavos, comision_proveedor_centavos, comision_bps_aplicada)").eq("academia_id", academia.id).order("creado_en", { ascending: false }).limit(100),
    supabase.from("minimos_retiro").select("moneda, monto_centavos"),
    supabase.from("academias").select("planes(dias_retencion, dias_entre_retiros)").eq("id", academia.id).single(),
  ]);
  const saldos = (sal ?? []) as Saldo[];
  const retiros = (ret ?? []) as Fila[];
  const cuentas = (cta ?? []) as Cuenta[];
  const movimientos = (mov ?? []) as unknown as Movimiento[];
  const minimos = Object.fromEntries((min ?? []).map((m) => [m.moneda, Number(m.monto_centavos)])) as Record<string, number>;
  const reglas = (ac?.planes as unknown as { dias_retencion: number; dias_entre_retiros: number } | null) ?? { dias_retencion: 14, dias_entre_retiros: 30 };
  const ahora = new Date();

  const rutas = retiros.flatMap((r) => (r.comprobante_ruta ? [r.comprobante_ruta] : []));
  const { data: firmadas } = rutas.length ? await supabase.storage.from("comprobantes").createSignedUrls(rutas, 3600) : { data: [] };
  const comprobante = new Map((firmadas ?? []).map((f) => [f.path, f.signedUrl]));
  const monedas = [...new Set([...saldos.map((s) => s.moneda), ...Object.keys(minimos), "USD"])];

  return (
    <>
      <Encabezado titulo="Billetera" subtitulo={`Retención de ${reglas.dias_retencion} días · un retiro cada ${reglas.dias_entre_retiros} días (plan ${academia.plan.nombre})`} />
      <Avisos sp={sp} />
      <p className="mb-4 text-sm text-suave">La comisión depende de cómo llegó el alumno. <Link className="underline" href={`/panel/enlace?academia=${academia.id}`}>Ver el origen de cada venta</Link></p>
      {cobrosDePrueba && <p className="mb-4 rounded-lg border border-borde bg-tarjeta px-3 py-2 text-sm text-suave">Modo de prueba: las ventas son simuladas y este saldo no es dinero real.</p>}

      <div className="space-y-4">
        {saldos.length === 0 && <Vacio titulo="Sin saldo todavía" texto={`Cada venta queda retenida ${reglas.dias_retencion} días y después pasa a disponible.`} />}
        {saldos.map((s) => {
          const minimo = minimos[s.moneda] ?? 0;
          const r = evaluarRetiro({ moneda: s.moneda, disponibleCentavos: Number(s.disponible_centavos), minimoCentavos: minimo, diasEntreRetiros: reglas.dias_entre_retiros, retiros, ahora });
          const verificadas = cuentas.filter((c) => c.estado === "verificada" && c.moneda === s.moneda);
          return (
            <Tarjeta key={s.moneda} className="p-5">
              <p className="text-sm text-suave">Podés retirar en {s.moneda}</p>
              <p className="mt-1 font-display text-3xl font-semibold tracking-tight">{$(r.retirableCentavos, s.moneda)}</p>
              <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-borde pt-4 text-sm">
                <div><dt className="text-suave">Retenido</dt><dd className="font-medium">{$(s.retenido_centavos, s.moneda)}</dd></div>
                <div><dt className="text-suave">En trámite</dt><dd className="font-medium">{$(r.comprometidoCentavos, s.moneda)}</dd></div>
                <div><dt className="text-suave">Cobrado</dt><dd className="font-medium">{$(s.liquidado_centavos, s.moneda)}</dd></div>
              </dl>
              {r.impedimento ? (
                <p className="mt-4 text-sm text-suave">{motivo(r.impedimento, s.moneda, minimo, reglas.dias_entre_retiros, r.proximoRetiro)}</p>
              ) : verificadas.length === 0 ? (
                <p className="mt-4 text-sm text-suave">Para retirar necesitás una cuenta en {s.moneda} verificada. Cargala más abajo.</p>
              ) : (
                <form action={solicitarRetiro} className="mt-5 grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
                  <input type="hidden" name="academia_id" value={academia.id} />
                  <input type="hidden" name="moneda" value={s.moneda} />
                  <Campo etiqueta="Monto a retirar">
                    <Input name="monto" type="number" inputMode="decimal" step="0.01" min={Math.max(minimo, 1) / 100} max={r.retirableCentavos / 100} defaultValue={r.retirableCentavos / 100} required />
                  </Campo>
                  <Campo etiqueta="Cuenta de cobro">
                    <Selector name="cuenta_cobro_id">{verificadas.map((c) => <option key={c.id} value={c.id}>{c.banco} · {c.numero_o_alias}</option>)}</Selector>
                  </Campo>
                  <BotonEnvio textoCargando="Solicitando…">Solicitar retiro</BotonEnvio>
                </form>
              )}
            </Tarjeta>
          );
        })}
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">Cuentas de cobro</h2>
        <div className="space-y-3">
          {cuentas.map((c) => (
            <Tarjeta key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0 text-sm">
                <p className="font-medium">{c.banco} · {c.numero_o_alias} <Etiqueta color={ESTADO_CUENTA[c.estado][1]}>{ESTADO_CUENTA[c.estado][0]}</Etiqueta></p>
                <p className="text-suave">{NOMBRE_TIPO_CUENTA[c.tipo_cuenta]} en {c.moneda} · {c.titular} · {c.documento_fiscal}</p>
                {c.motivo_rechazo && <p className="mt-1">Motivo: {c.motivo_rechazo}</p>}
              </div>
              <form action={quitarCuentaCobro}>
                <input type="hidden" name="academia_id" value={academia.id} />
                <input type="hidden" name="cuenta_id" value={c.id} />
                <BotonEnvio variante="secundario" textoCargando="Quitando…">Quitar</BotonEnvio>
              </form>
            </Tarjeta>
          ))}
          <Tarjeta className="p-4">
            <details open={cuentas.length === 0}>
              <summary className="cursor-pointer text-sm font-medium">Agregar una cuenta</summary>
              <form action={agregarCuentaCobro} className="mt-4 grid gap-4 md:grid-cols-2">
                <input type="hidden" name="academia_id" value={academia.id} />
                <Campo etiqueta="Titular"><Input name="titular" required minLength={2} maxLength={120} autoComplete="name" /></Campo>
                <Campo etiqueta="Identificación fiscal del titular"><Input name="documento_fiscal" required minLength={5} maxLength={40} placeholder="RUT, CUIT, CPF o documento" /></Campo>
                <Campo etiqueta="Banco o billetera"><Input name="banco" required minLength={2} maxLength={80} /></Campo>
                <Campo etiqueta="Tipo de cuenta"><Selector name="tipo_cuenta">{TIPOS_CUENTA.map((t) => <option key={t} value={t}>{NOMBRE_TIPO_CUENTA[t]}</option>)}</Selector></Campo>
                <Campo etiqueta="Número de cuenta o alias"><Input name="numero_o_alias" required minLength={3} maxLength={80} /></Campo>
                <Campo etiqueta="Moneda"><Selector name="moneda">{monedas.map((m) => <option key={m}>{m}</option>)}</Selector></Campo>
                <p className="text-xs text-suave md:col-span-2">Revisamos que la cuenta esté a nombre del titular antes del primer retiro. Para cambiar un dato, quitá la cuenta y cargala de nuevo.</p>
                <div className="md:col-span-2"><BotonEnvio textoCargando="Enviando…">Enviar a verificación</BotonEnvio></div>
              </form>
            </details>
          </Tarjeta>
        </div>
      </section>

      {retiros.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Retiros</h2>
          <div className="space-y-2">
            {retiros.map((r) => {
              const url = r.comprobante_ruta && comprobante.get(r.comprobante_ruta);
              return (
                <Tarjeta key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
                  <div>
                    <p className="font-medium">{$(r.monto_centavos, r.moneda)} <Etiqueta color={ESTADO_RETIRO[r.estado][1]}>{ESTADO_RETIRO[r.estado][0]}</Etiqueta></p>
                    <p className="text-suave">Pedido el {fecha(r.creado_en)}{r.destino?.banco && ` · ${r.destino.banco} ${r.destino.numero_o_alias}`}{r.pagada_en && ` · pagado el ${fecha(r.pagada_en)}`}{r.referencia_externa && ` · ref. ${r.referencia_externa}`}</p>
                    {r.notas && <p className="mt-1">Motivo: {r.notas}</p>}
                  </div>
                  {url && <a href={url} target="_blank" rel="noreferrer" className="underline">Ver comprobante</a>}
                </Tarjeta>
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold">Movimientos</h2>
        {movimientos.length === 0 ? (
          <Vacio titulo="Todavía no hay movimientos" />
        ) : (
          <ul className="divide-y divide-borde rounded-xl border border-borde bg-tarjeta">
            {movimientos.map((m) => {
              const t = m.tipo === "venta" ? m.transacciones : null;
              const retenido = m.estado === "retenido" && new Date(m.disponible_desde) > ahora;
              return (
                <li key={m.id} className="flex items-start justify-between gap-4 p-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{m.descripcion ?? m.tipo}</p>
                    <p className="text-suave">{fecha(m.creado_en)}{retenido && ` · disponible el ${fecha(m.disponible_desde)}`}</p>
                    {t && <p className="mt-1 text-xs text-suave">Bruto {$(t.monto_bruto_centavos, m.moneda)} · pasarela −{$(t.comision_proveedor_centavos, m.moneda)} · PulsoLook −{$(t.comision_plataforma_centavos, m.moneda)}{t.comision_bps_aplicada != null && ` (${t.comision_bps_aplicada / 100} %)`}</p>}
                  </div>
                  <p className="whitespace-nowrap font-medium tabular-nums">{Number(m.monto_centavos) > 0 && "+"}{$(m.monto_centavos, m.moneda)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

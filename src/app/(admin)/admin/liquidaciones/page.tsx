import { aprobarRetiro, procesarLote, rechazarRetiro, revisarCuentaCobro, subirComprobante } from "@/acciones/admin";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Boton, Encabezado, Etiqueta, Input, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";
import { ESTADO_RETIRO, NOMBRE_TIPO_CUENTA, retiroAbierto, type Retiro } from "@/dominio/retiros";
import { env } from "@/lib/env";
import { crearClienteServidor } from "@/lib/supabase/servidor";

interface DatosCuenta { banco: string; tipo_cuenta: keyof typeof NOMBRE_TIPO_CUENTA; numero_o_alias: string; titular: string; documento_fiscal: string }
interface Fila extends Retiro { id: string; academia_id: string; destino: Partial<DatosCuenta> & { detalle?: string }; notas: string | null; referencia_externa: string | null; comprobante_ruta: string | null; academias: { nombre: string } | null }
interface Cuenta extends DatosCuenta { id: string; moneda: string; creado_en: string; academias: { nombre: string } | null }
interface Saldo { academia_id: string; moneda: string; disponible_centavos: number }

const $ = (c: number, m: string) => formatearMonto({ centavos: Number(c), moneda: m });
const fecha = (f: string) => new Date(f).toLocaleDateString("es-UY", { timeZone: "America/Montevideo" });
const datosCuenta = (d: Fila["destino"]) =>
  d.detalle ?? [d.banco, d.tipo_cuenta && NOMBRE_TIPO_CUENTA[d.tipo_cuenta], d.numero_o_alias, d.titular, d.documento_fiscal].filter(Boolean).join(" · ");

function totales(filas: Fila[]) {
  const t: Record<string, number> = {};
  for (const f of filas) t[f.moneda] = (t[f.moneda] ?? 0) + Number(f.monto_centavos);
  return Object.entries(t).map(([m, c]) => $(c, m)).join(" + ");
}

function Rechazar({ id }: { id: string }) {
  return (
    <form action={rechazarRetiro} className="flex flex-1 gap-2 sm:flex-none">
      <input type="hidden" name="id" value={id} />
      <Input name="notas" required placeholder="Motivo del rechazo" className="min-w-0 sm:w-48" />
      <BotonEnvio variante="secundario" textoCargando="…">Rechazar</BotonEnvio>
    </form>
  );
}

export default async function RetirosAdmin({ searchParams }: PageProps<"/admin/liquidaciones">) {
  const sp = await searchParams;
  const supabase = await crearClienteServidor();
  const campos = "id, academia_id, monto_centavos, moneda, destino, estado, notas, creado_en, referencia_externa, comprobante_ruta, academias(nombre)";
  const [{ data: ab }, { data: ce }, { data: cta }] = await Promise.all([
    supabase.from("liquidaciones").select(campos).not("estado", "in", "(pagada,rechazada)").order("creado_en"),
    supabase.from("liquidaciones").select(campos).in("estado", ["pagada", "rechazada"]).order("creado_en", { ascending: false }).limit(50),
    supabase.from("cuentas_cobro").select("id, banco, tipo_cuenta, numero_o_alias, titular, documento_fiscal, moneda, creado_en, academias(nombre)").eq("estado", "pendiente").eq("activa", true).order("creado_en"),
  ]);
  const abiertas = ((ab ?? []) as unknown as Fila[]).filter((f) => retiroAbierto(f.estado));
  const cerradas = (ce ?? []) as unknown as Fila[];
  const cuentas = (cta ?? []) as unknown as Cuenta[];
  const nuevas = abiertas.filter((f) => f.estado === "solicitada");
  const aPagar = abiertas.filter((f) => f.estado !== "solicitada");

  const { data: sal } = abiertas.length
    ? await supabase.from("saldos_academia").select("academia_id, moneda, disponible_centavos").in("academia_id", [...new Set(abiertas.map((f) => f.academia_id))])
    : { data: [] };
  const saldo = new Map(((sal ?? []) as Saldo[]).map((s) => [`${s.academia_id}${s.moneda}`, Number(s.disponible_centavos)]));
  const sinSaldo = (f: Fila) => Number(f.monto_centavos) > (saldo.get(`${f.academia_id}${f.moneda}`) ?? 0);

  const rutas = cerradas.flatMap((r) => (r.comprobante_ruta ? [r.comprobante_ruta] : []));
  const { data: firmadas } = rutas.length ? await supabase.storage.from("comprobantes").createSignedUrls(rutas, 3600) : { data: [] };
  const comprobante = new Map((firmadas ?? []).map((f) => [f.path, f.signedUrl]));

  const resumen = (f: Fila) => (
    <div className="min-w-0 text-sm">
      <p className="font-medium">{f.academias?.nombre} · {$(f.monto_centavos, f.moneda)} <Etiqueta color={ESTADO_RETIRO[f.estado][1]}>{ESTADO_RETIRO[f.estado][0]}</Etiqueta></p>
      <p className="break-words text-suave">{fecha(f.creado_en)} · {datosCuenta(f.destino ?? {})}</p>
      {retiroAbierto(f.estado) && sinSaldo(f) && <p className="mt-1 font-medium">El saldo ya no alcanza: hubo un reembolso después del pedido.</p>}
    </div>
  );

  return (
    <>
      <Encabezado titulo="Retiros" subtitulo="Verificá cuentas, aprobá pedidos y registrá las transferencias. El saldo del docente baja al marcar el pago." />
      <Avisos sp={sp} />
      {env.PROVEEDOR_PAGOS === "demo" && <p className="mb-6 rounded-lg border border-borde bg-tarjeta px-3 py-2 text-sm font-medium">Modo de prueba: las ventas son simuladas. No transfieras dinero por estos retiros.</p>}

      <h2 className="mb-3 font-semibold">1. Cuentas por verificar ({cuentas.length})</h2>
      <div className="space-y-3">
        {cuentas.length === 0 && <Vacio titulo="No hay cuentas por verificar" />}
        {cuentas.map((c) => (
          <Tarjeta key={c.id} className="space-y-3 p-4">
            <div className="text-sm">
              <p className="font-medium">{c.academias?.nombre} · {c.titular}</p>
              <p className="break-words text-suave">{c.documento_fiscal} · {c.banco} · {NOMBRE_TIPO_CUENTA[c.tipo_cuenta]} en {c.moneda} · {c.numero_o_alias}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <form action={revisarCuentaCobro}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="decision" value="aprobar" /><BotonEnvio textoCargando="…">Verificar</BotonEnvio></form>
              <form action={revisarCuentaCobro} className="flex flex-1 gap-2 sm:flex-none"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="decision" value="rechazar" /><Input name="motivo" required placeholder="Motivo del rechazo" className="min-w-0 sm:w-48" /><BotonEnvio variante="secundario" textoCargando="…">Rechazar</BotonEnvio></form>
            </div>
          </Tarjeta>
        ))}
      </div>

      <h2 className="mb-3 mt-10 font-semibold">2. Pedidos por revisar ({nuevas.length})</h2>
      <div className="space-y-3">
        {nuevas.length === 0 && <Vacio titulo="No hay pedidos por revisar" />}
        {nuevas.map((f) => (
          <Tarjeta key={f.id} className="space-y-3 p-4">
            {resumen(f)}
            <div className="flex flex-wrap gap-2">
              <form action={aprobarRetiro}><input type="hidden" name="id" value={f.id} /><BotonEnvio textoCargando="…" disabled={sinSaldo(f)}>Aprobar</BotonEnvio></form>
              <Rechazar id={f.id} />
            </div>
          </Tarjeta>
        ))}
      </div>

      <h2 className="mb-1 mt-10 font-semibold">3. Para transferir ({aPagar.length})</h2>
      {aPagar.length > 0 && <p className="mb-3 text-sm text-suave">Total: {totales(aPagar)}</p>}
      <div className="space-y-3">
        {aPagar.length === 0 && <Vacio titulo="No hay retiros aprobados" />}
        {aPagar.map((f) => (
          <Tarjeta key={f.id} className="space-y-3 p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" name="ids" value={f.id} form="lote" defaultChecked={!sinSaldo(f)} disabled={sinSaldo(f)} className="mt-1 size-4 flex-none accent-electrico" />
              {resumen(f)}
            </label>
            <Rechazar id={f.id} />
          </Tarjeta>
        ))}
        {aPagar.length > 0 && (
          <form id="lote" action={procesarLote} className="flex flex-wrap gap-2 rounded-xl border border-borde bg-tarjeta p-4">
            <Input name="referencia" placeholder="Nº de transferencia o lote" className="sm:w-60" />
            <Boton name="accion" value="pagar">Marcar tildados como pagados</Boton>
            <Boton name="accion" value="procesando" variante="secundario">Pasar a procesando</Boton>
          </form>
        )}
      </div>

      <h2 className="mb-3 mt-10 font-semibold">Historial</h2>
      <div className="space-y-2">
        {cerradas.length === 0 && <Vacio titulo="Todavía no hay retiros cerrados" />}
        {cerradas.map((f) => {
          const url = f.comprobante_ruta && comprobante.get(f.comprobante_ruta);
          return (
            <Tarjeta key={f.id} className="space-y-2 p-4">
              {resumen(f)}
              {(f.referencia_externa || f.notas) && <p className="text-sm">{f.referencia_externa ? `Referencia: ${f.referencia_externa}` : `Motivo: ${f.notas}`}</p>}
              {url ? <a href={url} target="_blank" rel="noreferrer" className="text-sm underline">Ver comprobante</a> : f.estado === "pagada" && (
                <form action={subirComprobante} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={f.id} />
                  <input type="file" name="comprobante" required accept="application/pdf,image/jpeg,image/png,image/webp" aria-label="Comprobante" className="min-w-0 max-w-full text-sm" />
                  <BotonEnvio variante="secundario" textoCargando="Subiendo…">Adjuntar comprobante</BotonEnvio>
                </form>
              )}
            </Tarjeta>
          );
        })}
      </div>
    </>
  );
}

import { Encabezado, Tarjeta } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Admin" };

export default async function Metricas() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.rpc("metricas_admin");
  const m = (data ?? {}) as Record<string, number> & { ingresos?: Record<string, { bruto: number; plataforma: number }> };
  const tarjetas: [string, number | undefined][] = [
    ["Usuarios", m.usuarios], ["Academias", m.academias], ["Cursos publicados", m.cursos_publicados], ["Cursos en revisión", m.cursos_en_revision],
    ["Inscripciones activas", m.inscripciones], ["Entregas pendientes", m.entregas_pendientes], ["Suscripciones activas", m.suscripciones_activas], ["Liquidaciones pendientes", m.liquidaciones_pendientes],
  ];
  return (
    <>
      <Encabezado titulo="Métricas globales" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tarjetas.map(([t, v]) => <Tarjeta key={t} className="p-5"><p className="text-sm text-suave">{t}</p><p className="mt-1 text-3xl font-semibold">{v ?? 0}</p></Tarjeta>)}
      </div>
      <h2 className="mt-10 font-display text-xl font-semibold">Ingresos</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {Object.entries(m.ingresos ?? {}).map(([moneda, v]) => (
          <Tarjeta key={moneda} className="p-5">
            <p className="text-sm text-suave">{moneda}</p>
            <p className="mt-1 text-2xl font-semibold">{formatearMonto({ centavos: v.plataforma, moneda })}</p>
            <p className="text-sm text-suave">para la plataforma, de {formatearMonto({ centavos: v.bruto, moneda })} cobrados</p>
          </Tarjeta>
        ))}
        {!Object.keys(m.ingresos ?? {}).length && <p className="text-sm text-suave">Todavía no hay cobros.</p>}
      </div>
    </>
  );
}

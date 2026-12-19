import { pagarLiquidacion, rechazarLiquidacion } from "@/acciones/admin";
import { Avisos } from "@/componentes/creador/Avisos";
import { Boton, Encabezado, Etiqueta, Input, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";
import { crearClienteServidor } from "@/lib/supabase/servidor";

interface Fila { id: string; monto_centavos: number; moneda: string; metodo: string; destino: Record<string, string>; estado: string; creado_en: string; referencia_externa: string | null; academias: { nombre: string } }

export default async function LiquidacionesAdmin({ searchParams }: PageProps<"/admin/liquidaciones">) {
  const sp = await searchParams;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("liquidaciones").select("id, monto_centavos, moneda, metodo, destino, estado, creado_en, referencia_externa, academias(nombre)").order("creado_en", { ascending: false }).limit(100);
  const filas = (data ?? []) as unknown as Fila[];
  const pendientes = filas.filter((l) => l.estado === "solicitada" || l.estado === "procesando");
  return (
    <>
      <Encabezado titulo="Liquidaciones" subtitulo="Pagá por transferencia y marcá la liquidación como pagada: se descuenta del saldo del creador." />
      <Avisos sp={sp} />
      <div className="space-y-3">
        {pendientes.length === 0 && <Vacio titulo="No hay liquidaciones pendientes" />}
        {pendientes.map((l) => (
          <Tarjeta key={l.id} className="space-y-3 p-4">
            <div className="flex flex-wrap justify-between gap-2">
              <p className="font-medium">{l.academias?.nombre} · {formatearMonto({ centavos: l.monto_centavos, moneda: l.moneda })}</p>
              <p className="text-sm text-suave">{new Date(l.creado_en).toLocaleDateString("es-UY")} · {l.metodo}</p>
            </div>
            {Object.keys(l.destino ?? {}).length > 0 && <p className="text-sm">{Object.entries(l.destino).map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>}
            <div className="flex flex-wrap gap-2">
              <form action={pagarLiquidacion} className="flex gap-2"><input type="hidden" name="id" value={l.id} /><Input name="referencia" placeholder="Nº de transferencia" className="w-52" /><Boton className="whitespace-nowrap">Marcar pagada</Boton></form>
              <form action={rechazarLiquidacion} className="flex gap-2"><input type="hidden" name="id" value={l.id} /><Input name="notas" placeholder="Motivo" className="w-40" /><Boton variante="peligro">Rechazar</Boton></form>
            </div>
          </Tarjeta>
        ))}
      </div>
      <h2 className="mb-3 mt-10 font-semibold">Historial</h2>
      <div className="space-y-1 text-sm">
        {filas.filter((l) => !pendientes.includes(l)).map((l) => (
          <p key={l.id}>{new Date(l.creado_en).toLocaleDateString("es-UY")} · {l.academias?.nombre} · {formatearMonto({ centavos: l.monto_centavos, moneda: l.moneda })} · <Etiqueta color={l.estado === "pagada" ? "verde" : "rojo"}>{l.estado}</Etiqueta> {l.referencia_externa}</p>
        ))}
      </div>
    </>
  );
}

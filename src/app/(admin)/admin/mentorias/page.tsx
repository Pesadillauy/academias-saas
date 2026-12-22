import { devolverSimulada } from "@/acciones/mentoria";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Encabezado, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { importe } from "@/dominio/local";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Mentorías por devolver" };

interface Fila {
  id: string; inicia_en: string; motivo: string | null; docente: { nombre: string | null } | null; alumno: { nombre: string | null } | null;
  ordenes: { moneda: string; monto_centavos: number; proveedor: string; transacciones: { id_externo: string; tipo: string }[] } | null;
}

/** Devoluciones pedidas. El dinero se devuelve desde el medio de pago; cuando este avisa, la reserva se cierra sola. */
export default async function MentoriasAdmin({ searchParams }: PageProps<"/admin/mentorias">) {
  const sp = await searchParams;
  const db = await crearClienteServidor();
  const { data } = await db.from("mentoria_reservas")
    .select("id, inicia_en, motivo, docente:perfiles!docente_id(nombre), alumno:perfiles!alumno_id(nombre), ordenes(moneda, monto_centavos, proveedor, transacciones(id_externo, tipo))")
    .eq("estado", "por_devolver").order("creado_en");
  const filas = (data ?? []) as unknown as Fila[];
  return (
    <>
      <Encabezado titulo="Mentorías por devolver" subtitulo="Devolvé el total desde la cuenta de cobro, buscando el número de pago. Cuando se confirma, desaparece de esta lista y se descuenta solo de la billetera del docente." />
      <Avisos sp={sp} />
      {!filas.length && <Vacio titulo="No hay devoluciones pendientes" />}
      <ul className="space-y-2">
        {filas.map((r) => {
          const o = r.ordenes, pago = o?.transacciones.find((t) => t.tipo === "cobro")?.id_externo;
          return (
            <li key={r.id}>
              <Tarjeta className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
                <div className="min-w-0 space-y-1">
                  <p className="text-base font-semibold">{o && importe({ centavos: Number(o.monto_centavos), moneda: o.moneda })} a {r.alumno?.nombre || "alumno"}</p>
                  <p className="text-suave">Mentoría con {r.docente?.nombre || "docente"}, {new Date(r.inicia_en).toLocaleString("es-UY", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Montevideo" })}</p>
                  {r.motivo && <p>Motivo: {r.motivo}</p>}
                  <p className="break-all">Pago {pago ?? "sin número"} · {{ mercadopago: "Mercado Pago", stripe: "Stripe", demo: "Venta simulada" }[o?.proveedor ?? "demo"]}</p>
                </div>
                {o?.proveedor === "demo" && <form action={devolverSimulada}><input type="hidden" name="reserva" value={r.id} /><BotonEnvio variante="secundario" textoCargando="Anotando…">Anotar como devuelta</BotonEnvio></form>}
              </Tarjeta>
            </li>
          );
        })}
      </ul>
    </>
  );
}

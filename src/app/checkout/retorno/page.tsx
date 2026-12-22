import Link from "@/componentes/ui/Enlace";
import { EsperarPago } from "@/componentes/comun/EsperarPago";
import { BotonLink, Tarjeta } from "@/componentes/ui/basicos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** La vuelta del proveedor solo informa: el acceso lo otorga el webhook. */
export default async function Retorno({ searchParams }: PageProps<"/checkout/retorno">) {
  const sp = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: o } = await supabase.from("ordenes").select("estado, tipo, curso_id, academia_id").eq("id", String(sp.orden)).maybeSingle();
  const pagada = o?.estado === "pagada";
  const publicidad = o?.tipo === "promocion";
  const mentoria = o?.tipo === "mentoria";
  const { data: reserva } = mentoria ? await supabase.from("mentoria_reservas").select("id, estado").eq("orden_id", String(sp.orden)).maybeSingle() : { data: null };
  return (
    <div className="mx-auto max-w-md px-4 py-20">
      <Tarjeta className="p-8 text-center">
        <h1 className="font-display text-2xl font-semibold">{pagada ? "¡Pago confirmado!" : sp.fallo ? "El pago no se completó" : "Estamos confirmando tu pago"}</h1>
        <p className="mt-2 text-sm text-suave">
          {pagada ? (publicidad ? "Tu promoción ya está en la página." : mentoria ? (reserva?.estado === "sin_horario" ? "El horario se ocupó antes de que entrara el pago. Elegí otro." : "Tu videollamada quedó reservada. Ahora mandá tu trabajo.") : "Ya tenés acceso.") : sp.fallo ? "Podés intentarlo de nuevo cuando quieras." : "Puede tardar unos segundos. Esta página se actualiza sola."}
        </p>
        {o?.estado === "pendiente" && !sp.fallo && <EsperarPago />}
        {pagada && !publicidad && <p className="mt-4 text-sm text-suave">Tenés 10 días corridos para arrepentirte y recuperar tu dinero con el <Link className="underline underline-offset-4" href="/arrepentimiento">Botón de arrepentimiento</Link>. Si ya usaste una parte, esa parte se puede descontar.</p>}
        <div className="mt-6">
          {pagada && o?.tipo === "curso" ? <BotonLink href={`/aula/${o.curso_id}`}>Ir al aula</BotonLink> : mentoria && reserva ? <BotonLink href={`/mentorias/${reserva.id}`}>Ver mi mentoría</BotonLink> : publicidad ? <BotonLink href={`/panel/publicidad?academia=${o?.academia_id}`}>Ver mi publicidad</BotonLink> : <BotonLink href="/mi-aprendizaje">Ir a mi aprendizaje</BotonLink>}
        </div>
      </Tarjeta>
    </div>
  );
}

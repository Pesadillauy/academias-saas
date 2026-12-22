import { BotonLink, Tarjeta } from "@/componentes/ui/basicos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** La vuelta del proveedor solo informa: el acceso lo otorga el webhook. */
export default async function Retorno({ searchParams }: PageProps<"/checkout/retorno">) {
  const sp = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: o } = await supabase.from("ordenes").select("estado, tipo, curso_id, academia_id").eq("id", String(sp.orden)).maybeSingle();
  const pagada = o?.estado === "pagada";
  const publicidad = o?.tipo === "promocion";
  return (
    <div className="mx-auto max-w-md px-4 py-20">
      <Tarjeta className="p-8 text-center">
        <h1 className="font-display text-2xl font-semibold">{pagada ? "¡Pago confirmado!" : sp.fallo ? "El pago no se completó" : "Estamos confirmando tu pago"}</h1>
        <p className="mt-2 text-sm text-suave">
          {pagada ? (publicidad ? "Tu promoción ya está en la página." : "Ya tenés acceso.") : sp.fallo ? "Podés intentarlo de nuevo cuando quieras." : "Puede tardar unos segundos. Recargá esta página en un momento."}
        </p>
        <div className="mt-6">
          {pagada && o?.tipo === "curso" ? <BotonLink href={`/aula/${o.curso_id}`}>Ir al aula</BotonLink> : publicidad ? <BotonLink href={`/panel/publicidad?academia=${o?.academia_id}`}>Ver mi publicidad</BotonLink> : <BotonLink href="/mi-aprendizaje">Ir a mi aprendizaje</BotonLink>}
        </div>
      </Tarjeta>
    </div>
  );
}

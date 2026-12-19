import { suscribirmePlan } from "@/acciones/inscripciones";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Encabezado, MensajeError, Tarjeta } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";
import { porcentajeComision } from "@/dominio/planes/limites";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Planes" };

interface Plan {
  id: string; slug: string; nombre: string; audiencia: "alumno" | "creador"; es_gratuito: boolean; comision_bps: number; beneficios: string[];
  planes_precios: { moneda: string; monto_centavos: number; proveedor: string }[];
}

export default async function Planes({ searchParams }: PageProps<"/planes">) {
  const sp = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  const { data } = await supabase.from("planes").select("id, slug, nombre, audiencia, es_gratuito, comision_bps, beneficios, planes_precios(moneda, monto_centavos, proveedor)").eq("activo", true).order("orden");
  const planes = (data ?? []) as Plan[];
  let academiaId: string | undefined;
  if (auth.user) {
    const { data: a } = await supabase.from("academia_miembros").select("academia_id").eq("perfil_id", auth.user.id).eq("rol", "propietario").limit(1).maybeSingle();
    academiaId = a?.academia_id;
  }
  const bloque = (aud: Plan["audiencia"], titulo: string, sub: string) => (
    <section className="mt-10">
      <h2 className="font-display text-xl font-semibold">{titulo}</h2>
      <p className="text-sm text-suave">{sub}</p>
      <div className="mt-5 grid gap-5 md:grid-cols-3">
        {planes.filter((p) => p.audiencia === aud).map((p) => {
          const precio = p.planes_precios.find((x) => x.moneda === "USD") ?? p.planes_precios[0];
          return (
            <Tarjeta key={p.id} className="flex flex-col p-6">
              <h3 className="text-lg font-semibold">{p.nombre}</h3>
              <p className="mt-2 text-3xl font-semibold">{p.es_gratuito || !precio ? "Gratis" : formatearMonto({ centavos: precio.monto_centavos, moneda: precio.moneda })}<span className="text-sm font-normal text-suave">{p.es_gratuito ? "" : " / mes"}</span></p>
              {aud === "creador" && <p className="mt-1 text-sm text-suave">Comisión por venta: {porcentajeComision(p)}</p>}
              <ul className="mt-4 flex-1 space-y-1.5 text-sm">{p.beneficios.map((b) => <li key={b}>✓ {b}</li>)}</ul>
              {!p.es_gratuito && auth.user && (aud === "alumno" || academiaId) && (
                <form action={suscribirmePlan} className="mt-5 space-y-2">
                  <input type="hidden" name="plan_id" value={p.id} />
                  {academiaId && aud === "creador" && <input type="hidden" name="academia_id" value={academiaId} />}
                  <select name="moneda" className="w-full rounded-lg border border-borde px-3 py-2 text-sm">
                    {[...new Set(p.planes_precios.map((x) => x.moneda))].map((m) => <option key={m}>{m}</option>)}
                  </select>
                  <BotonEnvio className="w-full" textoCargando="Abriendo pago…">Elegir {p.nombre}</BotonEnvio>
                </form>
              )}
              {!p.es_gratuito && aud === "creador" && auth.user && !academiaId && <p className="mt-5 text-sm text-suave">Primero creá tu academia en el panel.</p>}
            </Tarjeta>
          );
        })}
      </div>
    </section>
  );
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Encabezado titulo="Planes" subtitulo="Para aprender sin límites o para vender tus cursos pagando menos comisión." />
      <MensajeError mensaje={typeof sp.error === "string" ? sp.error : undefined} />
      {bloque("alumno", "Para alumnos", "Acceso al catálogo multi-rubro y a clases en vivo.")}
      {bloque("creador", "Para creadores y academias", "Más cursos, salas más grandes, grabación y menor comisión.")}
    </div>
  );
}

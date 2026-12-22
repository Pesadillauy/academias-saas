import { metadatosPublicos } from "@/lib/seo";
import Link from "next/link";
import {cobrosDePrueba} from "@/lib/env";
import { suscribirmePlan } from "@/acciones/inscripciones";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Encabezado, MensajeError, Tarjeta } from "@/componentes/ui/basicos";
import { firmaPrecio } from "@/dominio/local";
import { precioPlan } from "@/lib/precios";
import { reglasOrigen } from "@/lib/origen";
import { porcentajeComision } from "@/dominio/planes/limites";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = metadatosPublicos({ titulo: "Planes", descripcion: "Planes para alumnos, docentes y academias de PulsoLook.", ruta: "/planes" });

interface Plan {
  id: string; slug: string; nombre: string; audiencia: "alumno" | "creador"; es_gratuito: boolean; comision_bps: number; beneficios: string[];
  planes_precios: { moneda: string; monto_centavos: number; activo: boolean; proveedor: string }[];
}

export default async function Planes({ searchParams }: PageProps<"/planes">) {
  const sp = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  const { data } = await supabase.from("planes").select("id, slug, nombre, audiencia, es_gratuito, comision_bps, beneficios, planes_precios(moneda, monto_centavos, proveedor, activo)").eq("activo", true).order("orden");
  const planes = (data ?? []) as Plan[];
  let academiaId: string | undefined;
  if (auth.user) {
    const { data: a } = await supabase.from("academia_miembros").select("academia_id").eq("perfil_id", auth.user.id).eq("rol", "propietario").limit(1).maybeSingle();
    academiaId = a?.academia_id;
  }
  const precios=new Map(await Promise.all(planes.map(async p=>[p.id,p.es_gratuito?null:await precioPlan(p.planes_precios)] as const)));
  const bloque = (aud: Plan["audiencia"], titulo: string, sub: string) => (
    <section className="mt-10">
      <h2 className="font-display text-xl font-semibold">{titulo}</h2>
      <p className="text-sm text-suave">{sub}</p>
      <div className="mt-5 grid gap-5 md:grid-cols-3">
        {planes.filter((p) => p.audiencia === aud).map((p) => {
          const precio=precios.get(p.id);
          return (
            <Tarjeta key={p.id} className="flex flex-col p-6">
              <h3 className="text-lg font-semibold">{p.nombre}</h3>
              <p className="mt-2 text-3xl font-semibold">{p.es_gratuito ? "Gratis" : precio?.texto ?? "Sin tarifa disponible"}<span className="text-sm font-normal text-suave">{precio ? " / mes" : ""}</span></p>{precio?.cambio&&<a className="block mt-2 text-xs underline" target="_blank" rel="noreferrer" href="https://www.exchangerate-api.com">Cambio de referencia · ExchangeRate-API</a>}
              {aud === "creador" && <p className="mt-1 text-sm text-suave">Comisión por venta: {porcentajeComision(p)}</p>}
              <ul className="mt-4 flex-1 space-y-1.5 text-sm">{p.beneficios.map((b) => <li key={b}>✓ {b}</li>)}</ul>
              {!p.es_gratuito && precio && auth.user && (aud === "alumno" || academiaId) && (
                <form action={suscribirmePlan} className="mt-5 space-y-2">
                  <input type="hidden" name="plan_id" value={p.id} />
                  {academiaId && aud === "creador" && <input type="hidden" name="academia_id" value={academiaId} />}
                  <input type="hidden" name="precio_visto" value={firmaPrecio(precio.cobro)} />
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
  const origen = await reglasOrigen();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Encabezado titulo="Planes" subtitulo="Para aprender sin límites o para vender tus cursos pagando menos comisión." />
      {cobrosDePrueba&&<p className="my-3 text-sm">Pagos de prueba · No se realizará ningún cargo.</p>}<MensajeError mensaje={typeof sp.error === "string" ? sp.error : undefined} />
      {bloque("alumno", "Para alumnos", "Acceso al catálogo multi-rubro y a clases en vivo.")}
      <p className="mt-8 text-sm text-suave">El plan se renueva solo cada mes hasta que lo canceles. Lo cancelás cuando quieras desde <Link className="underline underline-offset-4" href="/ayuda/pedir?tema=pago">Ayuda</Link>, y tenés 10 días corridos desde la compra para <Link className="underline underline-offset-4" href="/arrepentimiento">arrepentirte</Link>.</p>
      {bloque("creador", "Para creadores y academias", "Más cursos, salas más grandes, grabación y menor comisión.")}
      {origen && <p className="mt-6 text-sm text-suave">Si el alumno llega por el enlace de tu academia, la comisión es de {porcentajeComision({ comision_bps: origen.docente_bps })} como máximo. Si lo trajo un anuncio pagado por PulsoLook, es de {porcentajeComision({ comision_bps: origen.publicidad_bps })}. En los demás casos vale la de tu plan.</p>}
    </div>
  );
}

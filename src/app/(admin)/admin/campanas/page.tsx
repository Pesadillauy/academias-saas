import { cambiarCampana, crearCampana } from "@/acciones/origen";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Campo, Encabezado, Etiqueta, Input, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { porcentajeComision } from "@/dominio/planes/limites";
import { env } from "@/lib/env";
import { reglasOrigen } from "@/lib/origen";
import { urlSitio } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Campañas" };

export default async function Campanas({ searchParams }: PageProps<"/admin/campanas">) {
  const sp = await searchParams;
  const db = await crearClienteServidor();
  const [reglas, { data: campanas }, { data: rs }] = await Promise.all([
    reglasOrigen(),
    db.from("campanas").select("id, slug, nombre, destino, activa").order("creado", { ascending: false }),
    db.rpc("resumen_campanas"),
  ]);
  const resumen = new Map(((rs ?? []) as { campana_id: string; abrieron: number; ingresaron: number }[]).map((r) => [r.campana_id, r]));
  const url = (slug: string) => urlSitio(`/promo/${slug}`, env.NEXT_PUBLIC_SITIO_URL);
  return (
    <>
      <Encabezado titulo="Campañas" subtitulo="Cada anuncio que pagás afuera (Instagram, Google, TikTok) lleva su propio enlace. Así queda registrado que ese alumno lo trajo PulsoLook." />
      <Avisos sp={sp} />
      {reglas && <p className="mb-6 text-sm text-suave">Si compra un curso o una mentoría dentro de los {reglas.dias} días, PulsoLook se queda con el {porcentajeComision({ comision_bps: reglas.publicidad_bps })}. Sin este enlace en el anuncio, se cobra la comisión normal.</p>}
      <Tarjeta className="p-5">
        <form action={crearCampana} className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre" ayuda="Lo ve el docente en cada venta que trajo esta campaña."><Input name="nombre" required minLength={3} maxLength={80} placeholder="Instagram verano" /></Campo>
          <Campo etiqueta="Página a la que lleva" ayuda="Pegá la dirección. Vacío lleva al inicio."><Input name="destino" maxLength={300} placeholder="/explorar" /></Campo>
          <div className="sm:col-span-2"><BotonEnvio textoCargando="Creando…">Crear enlace</BotonEnvio></div>
        </form>
      </Tarjeta>
      <div className="mt-6 space-y-2">
        {!campanas?.length && <Vacio titulo="Todavía no hay campañas" />}
        {campanas?.map((c) => (
          <Tarjeta key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <div className="min-w-0">
              <p className="font-medium">{c.nombre} {!c.activa && <Etiqueta>Apagada</Etiqueta>}</p>
              <p className="mt-1 select-all text-suave [overflow-wrap:anywhere]">{url(c.slug)}</p>
              <p className="mt-1 text-suave">Lleva a {c.destino} · últimos 30 días: {resumen.get(c.id)?.abrieron ?? 0} visitas, {resumen.get(c.id)?.ingresaron ?? 0} con cuenta</p>
            </div>
            <form action={cambiarCampana}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="activa" value={c.activa ? "0" : "1"} /><BotonEnvio variante="secundario" textoCargando="…">{c.activa ? "Apagar" : "Encender"}</BotonEnvio></form>
          </Tarjeta>
        ))}
      </div>
    </>
  );
}

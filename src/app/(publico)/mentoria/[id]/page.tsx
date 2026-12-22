import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { cache } from "react";
import { reservarMentoria } from "@/acciones/mentoria";
import { CUOTAS_MAXIMAS, proveedorParaMoneda } from "@/adaptadores/pagos";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { QuienVende } from "@/componentes/curso/QuienVende";
import { ElegirHorario } from "@/componentes/mentoria/ElegirHorario";
import "@/componentes/mentoria/mentoria.css";
import { Avatar } from "@/componentes/ui/Avatar";
import { AreaTexto, BotonLink, Campo, Tarjeta } from "@/componentes/ui/basicos";
import { firmaPrecio, importe } from "@/dominio/local";
import { cobrosDePrueba } from "@/lib/env";
import { huecos, ofertaMentoria } from "@/lib/mentorias";
import { precioCurso } from "@/lib/precios";
import { metadatosPublicos } from "@/lib/seo";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

const cargar = cache(async (id: string) => (/^[0-9a-f-]{36}$/i.test(id) ? ofertaMentoria(await crearClienteServidor(), id) : null));

export async function generateMetadata({ params }: PageProps<"/mentoria/[id]">): Promise<Metadata> {
  const { id } = await params;
  const o = await cargar(id);
  if (!o) return {};
  // La oferta puede pausarse en cualquier momento: a Google va solo el listado.
  return { ...metadatosPublicos({ titulo: `Mentoría con ${o.perfiles?.nombre || "docente"}`, descripcion: o.descripcion || "Videollamada privada para que te corrija tu trabajo.", ruta: `/mentoria/${id}`, imagen: o.perfiles?.avatar_url }), robots: { index: false } };
}

export default async function Mentoria({ params, searchParams }: PageProps<"/mentoria/[id]">) {
  const { id } = await params, sp = await searchParams;
  const o = await cargar(id);
  if (!o) notFound();
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  const propia = user?.id === o.docente_id;
  const [precio, libres] = await Promise.all([precioCurso(o), user && !propia ? huecos(db, { mentoria: id }) : []]);
  const p = o.perfiles;
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Avisos sp={sp} />
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar nombre={p?.nombre} foto={p?.avatar_url} t={72} />
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-semibold leading-tight">Mentoría con {p?.nombre || "tu docente"}</h1>
              <p className="mt-1 text-sm text-suave">{p?.oficio && `${p.oficio} · `}<Link className="underline" href={`/a/${o.academias!.slug}`}>{o.academias!.nombre}</Link></p>
            </div>
          </div>
          {o.descripcion && <p className="whitespace-pre-line leading-relaxed [overflow-wrap:anywhere]">{o.descripcion}</p>}
          <ol className="space-y-3">
            {["Elegís día y hora, y pagás.", "Mandás fotos o un video de tu trabajo.", `Hablan ${o.duracion_min} minutos por videollamada, los dos solos.`, "Te queda la corrección por escrito."].map((t, i) => (
              <li key={t} className="flex gap-3"><b className="w-5 flex-none text-secundario">{i + 1}</b><span>{t}</span></li>
            ))}
          </ol>
          <p className="text-sm text-suave">Podés cambiar el horario hasta 24 horas antes, y arrepentirte y cancelar con devolución total hasta que empiece. Si el docente cancela o no entra, elegís otro horario o recuperás tu dinero.</p>
        </div>

        <Tarjeta className="min-w-0 self-start p-5">
          <p className="text-3xl font-semibold">{precio.texto}</p>
          <p className="mt-1 text-sm text-suave">{o.duracion_min} minutos · Pago único</p>
          {proveedorParaMoneda(precio.base.moneda) === "mercadopago" && <p className="mt-1 text-sm text-suave">Hasta {CUOTAS_MAXIMAS} cuotas sin interés con tarjeta de crédito en Mercado Pago, según tu tarjeta.</p>}
          <div className="mt-5">
            {!user ? <BotonLink className="w-full" href={`/ingresar?siguiente=/mentoria/${id}`}>Ingresá para ver los horarios</BotonLink>
              : propia ? <BotonLink className="w-full" variante="secundario" href="/panel/mentorias">Editar mi mentoría</BotonLink>
              : (
                <form action={reservarMentoria} className="space-y-5">
                  <input type="hidden" name="mentoria" value={id} />
                  <input type="hidden" name="precio_visto" value={firmaPrecio(precio.cobro)} />
                  <ElegirHorario inicios={libres} />
                  {libres.length > 0 && <>
                    <Campo etiqueta="¿Qué querés que te corrija?" ayuda="Opcional. Las fotos y videos los subís después de pagar."><AreaTexto name="pedido" maxLength={1000} placeholder="Por ejemplo: se me marca la línea entre el 1 y el 2" /></Campo>
                    <BotonEnvio className="w-full" textoCargando="Abriendo el pago…">Reservar y pagar {importe(precio.cobro)}</BotonEnvio>
                    <p className="text-sm text-suave">Te guardamos el horario 30 minutos mientras pagás.</p>
                  </>}
                </form>
              )}
          </div>
          <div className="mt-3"><QuienVende datos={o.academias!.datos_vendedor} academia={o.academias!.nombre} /></div>
          {cobrosDePrueba && <p className="mt-3 text-sm font-medium">Modo de prueba: no se cobra dinero real.</p>}
        </Tarjeta>
      </div>
    </div>
  );
}

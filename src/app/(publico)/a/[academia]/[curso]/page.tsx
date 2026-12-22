import type { Metadata } from "next";
import Link from "next/link";
import { Denunciar } from "@/componentes/cuidado/Denunciar";
import { notFound } from "next/navigation";
import { cache } from "react";
import { jsonLd, metadatosPublicos } from "@/lib/seo";
import { comprarCurso, inscribirme } from "@/acciones/inscripciones";
import {cobrosDePrueba} from "@/lib/env";
import { CUOTAS_MAXIMAS, proveedorParaMoneda } from "@/adaptadores/pagos";
import {precioCurso} from "@/lib/precios";
import { descuentoDeEnlace } from "@/lib/origen";
import {firmaPrecio, importe} from "@/dominio/local";
import { precioTexto } from "@/componentes/catalogo/TarjetaCurso";
import { Vista } from "@/componentes/comun/Vista";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { ProveedorTema, type Tema } from "@/componentes/tema/ProveedorTema";
import { AntesDeEmpezar, EnNumeros, ParaQuien, QuienEnsena, Seccion, type Docente } from "@/componentes/curso/Detalles";
import { Promedio, type Valoracion } from "@/componentes/curso/Estrellas";
import { QuienVende } from "@/componentes/curso/QuienVende";
import { Opiniones } from "@/componentes/curso/Opiniones";
import { BotonLink, Etiqueta, MensajeError, Tarjeta } from "@/componentes/ui/basicos";
import { accionDeAcceso, type ModeloAcceso } from "@/dominio/acceso/puede-acceder";
import { DIAS_ARREPENTIMIENTO } from "@/dominio/cuidado";
import { DIAS_GARANTIA, modulosEnGarantia } from "@/dominio/garantia";
import { enlaceConsulta, MODALIDADES, normalizarFicha, proximoInicio } from "@/dominio/ficha";
import { TarjetaMentoria } from "@/componentes/mentoria/TarjetaMentoria";
import "@/componentes/mentoria/mentoria.css";
import { normalizarRedes } from "@/dominio/redes";
import { ofertasMentoria } from "@/lib/mentorias";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { NIVELES } from "@/lib/tipos";
import { conBase } from "@/lib/rutas";

const ETIQUETA_REQ: Record<string, string> = { quiz: "Quiz", entrega_multimedia: "Entrega de práctica", asistencia_vivo: "Clase en vivo", revision_docente: "Revisión docente" };

const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

const cargar = cache(async (academia: string, slug: string) => {
  const supabase = await crearClienteServidor();
  return (await supabase
    .from("cursos")
    .select("id, academia_id, titulo, subtitulo, descripcion, portada_url, nivel, modelo_acceso, precio_centavos, moneda, beneficios_compra, desbloqueo_secuencial, emite_certificado, estado, ficha, academias!inner(slug, nombre, tema, verificada, redes, ejemplo, datos_vendedor), rubros(*), perfiles:instructor_id(id, nombre, usuario, avatar_url, bio, oficio, experiencia, puntos_reputacion)")
    .eq("slug", slug)
    .eq("academias.slug", academia)
    .maybeSingle()).data;
});

export async function generateMetadata({ params }: PageProps<"/a/[academia]/[curso]">): Promise<Metadata> {
  const { academia, curso } = await params;
  const c = await cargar(academia, curso);
  if (!c) return {};
  const { nombre, ejemplo } = c.academias as unknown as { nombre: string; ejemplo: boolean };
  return { ...metadatosPublicos({ titulo: `${c.titulo}, con ${nombre}`, descripcion: c.subtitulo || c.descripcion || `Curso de ${nombre} en PulsoLook.`, ruta: `/a/${academia}/${curso}`, imagen: c.portada_url }), ...(c.estado !== "publicado" || ejemplo ? { robots: { index: false } } : {}) };
}

export default async function FichaCurso({ params, searchParams }: PageProps<"/a/[academia]/[curso]">) {
  const { academia, curso: slug } = await params;
  const sp = await searchParams;
  const supabase = await crearClienteServidor();
  const c = await cargar(academia, slug);
  if (!c) notFound();

  const [{ data: auth }, { data: modulos }, { data: requisitos }, { data: vivos }, { data: valoracion }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("modulos").select("id, orden, titulo, descripcion, es_vista_previa").eq("curso_id", c.id).eq("publicado", true).order("orden"),
    supabase.from("requisitos_modulo").select("modulo_id, tipo, modulos!inner(curso_id)").eq("modulos.curso_id", c.id),
    supabase.from("sesiones_vivo").select("id, titulo, inicia_en").eq("curso_id", c.id).eq("estado", "programada").gte("inicia_en", new Date().toISOString()).order("inicia_en").limit(3),
    supabase.from("cursos_valoracion").select("promedio, cantidad").eq("curso_id", c.id).maybeSingle<Valoracion>(),
  ]);
  const seVende = ["pago_unico", "pago_unico_o_suscripcion"].includes(c.modelo_acceso);
  const descuento = seVende ? await descuentoDeEnlace(supabase, c.academia_id) : 0;
  const precio = seVende ? await precioCurso(c, descuento) : null;
  const sinDescuento = descuento ? await precioCurso(c) : null;
  const user = auth.user;
  let inscripto = false, porPlan=false;
  let tieneSuscripcion = false;
  if (user) {
    const [{ data: ins }, { data: sus }] = await Promise.all([
      supabase.from("inscripciones").select("id,origen").eq("curso_id", c.id).eq("perfil_id", user.id).eq("estado", "activa").maybeSingle(),
      supabase.rpc("tiene_suscripcion_alumno_activa", { p_perfil: user.id }),
    ]);
    porPlan=ins?.origen==="suscripcion";
    inscripto = Boolean(ins)&&(!porPlan||Boolean(sus));
    tieneSuscripcion = Boolean(sus);
  }
  const [mentoria] = c.perfiles ? await ofertasMentoria(supabase, { docente: (c.perfiles as unknown as Docente).id }) : [];
  const ac = c.academias as unknown as { slug: string; nombre: string; tema: Tema; verificada: boolean; redes: unknown; datos_vendedor: unknown };
  const instructor = c.perfiles as unknown as Docente | null;
  const ficha = normalizarFicha(c.ficha), inicio = proximoInicio(ficha, new Date().toLocaleDateString("en-CA", { timeZone: "America/Montevideo" }));
  const consulta = enlaceConsulta(normalizarRedes(ac.redes).whatsapp, c.titulo);
  const fechas = ([["Empieza", inicio], ["Horario", ficha.horario], ["Duración", ficha.duracion], ["Lugar", ficha.lugar]] as const).filter(([, v]) => v);
  const accion = accionDeAcceso(c.modelo_acceso as ModeloAcceso, { inscripto, tieneSuscripcion, logueado: Boolean(user) });
  const ruta = `/a/${academia}/${slug}`;
  const sinPerder = modulosEnGarantia(modulos?.length ?? 0);
  const portada = c.portada_url || (c.rubros as unknown as { imagen_url?: string | null } | null)?.imagen_url;
  const reqPorModulo = new Map<string, string[]>();
  (requisitos ?? []).forEach((r) => reqPorModulo.set(r.modulo_id, [...(reqPorModulo.get(r.modulo_id) ?? []), r.tipo]));
  const error = uno(sp.error);
  const rubro = (c.rubros as unknown as { slug: string } | null)?.slug;

  return (
    <ProveedorTema tema={ac.tema}>
      {rubro && c.estado === "publicado" && instructor?.id !== user?.id && <Vista rubro={rubro} cuenta={!!user} />}
      {c.estado === "publicado" && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@type": "Course", name: c.titulo, description: (c.subtitulo || c.descripcion || c.titulo).slice(0, 500), inLanguage: "es", provider: { "@type": "Organization", name: ac.nombre }, ...(valoracion && { aggregateRating: { "@type": "AggregateRating", ratingValue: valoracion.promedio, reviewCount: valoracion.cantidad, bestRating: 5 } }) }) }} />}
      <section className="relative overflow-hidden bg-primario text-white">
        {portada && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={conBase(portada)} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_right,rgb(11_13_18/0.88),rgb(11_13_18/0.45))]" />
          </>
        )}
        <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-[1fr_340px]">
          <div>
            <p className="text-sm opacity-80"><a href={conBase(`/a/${ac.slug}`)} className="underline">{ac.nombre}</a> · {(c.rubros as unknown as { nombre: string } | null)?.nombre} · {NIVELES[c.nivel as keyof typeof NIVELES]}</p>
            <h1 className="mt-2 font-display text-4xl font-semibold leading-tight">{c.titulo}</h1>
            {c.subtitulo && <p className="mt-3 text-lg opacity-90">{c.subtitulo}</p>}
            <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {instructor?.nombre && <span className="opacity-80">Con {instructor.nombre}</span>}
              {valoracion && <a href="#opiniones"><Promedio v={valoracion} /></a>}
              <span className="rounded-full border border-white/40 px-2.5 py-0.5 text-xs font-medium">{MODALIDADES[ficha.modalidad]}</span>
            </p>
            {c.estado !== "publicado" && <p className="mt-3"><Etiqueta color="ambar">Vista previa: {c.estado.replace("_", " ")}</Etiqueta></p>}
          </div>
          <Tarjeta id="inscribirme" className="scroll-mt-20 self-start p-5 text-texto">
            {precio&&<p className="mb-2 text-sm font-semibold">Curso completo · Pago único</p>}{sinDescuento && <p className="text-sm text-suave"><s>{importe(sinDescuento.cobro)}</s></p>}<p className="text-2xl font-semibold">{precio?.texto??precioTexto(c)}</p>{descuento > 0 && <p className="mt-1 text-sm font-medium">{descuento} % de descuento por llegar con el enlace de {ac.nombre}</p>}{precio?.cambio&&<a className="block mt-2 text-xs underline" target="_blank" rel="noreferrer" href="https://www.exchangerate-api.com">Cambio de referencia · ExchangeRate-API</a>}
            {precio&&<div className="my-4 text-sm space-y-2">
              {cobrosDePrueba&&<p>Pago de prueba. No se realizará ningún cargo.</p>}<p>Incluye todas las clases del curso. Sin mensualidad ni cargos por clase.</p>
              {proveedorParaMoneda(precio.base.moneda) === "mercadopago" && <p>Pagá en hasta {CUOTAS_MAXIMAS} cuotas sin interés con tarjeta de crédito en Mercado Pago, según tu tarjeta.</p>}
              {ficha.modalidad === "online" && <p><strong>Garantía de {DIAS_GARANTIA} días.</strong> {sinPerder === 0 ? "Si el curso no es para vos y todavía no completaste módulos, te devolvemos el total." : sinPerder === 1 ? "Si el curso no es para vos y completaste hasta 1 módulo, te devolvemos el total." : `Si el curso no es para vos y completaste hasta ${sinPerder} módulos, te devolvemos el total.`} <Link className="underline underline-offset-4" href="/legales/reembolsos">Ver condiciones</Link></p>}
              <p>Podés <Link className="underline underline-offset-4" href="/arrepentimiento">arrepentirte</Link> dentro de los {DIAS_ARREPENTIMIENTO} días corridos desde la compra.</p>
              {c.beneficios_compra?.length>0&&<><strong>Extras incluidos con la compra</strong><ul>{c.beneficios_compra.map((b:string,i:number)=><li key={i} className="mt-1 break-words">✓ {b}</li>)}</ul></>}
            </div>}
            <div className="mt-4 space-y-2">
              <MensajeError mensaje={error} />
              {accion === "ir_al_aula" && <BotonLink href={`/aula/${c.id}`} className="w-full">Ir al aula</BotonLink>}
              {accion === "ingresar" && <BotonLink href={`/ingresar?siguiente=${ruta}`} className="w-full">Ingresá para empezar</BotonLink>}
              {accion === "inscribirse" && (
                <form action={inscribirme}><input type="hidden" name="curso_id" value={c.id} /><input type="hidden" name="ruta" value={ruta} /><BotonEnvio className="w-full" textoCargando="Inscribiendo…">Empezar ahora</BotonEnvio></form>
              )}
              {(accion === "comprar"|| (user && c.modelo_acceso==="pago_unico_o_suscripcion" && (porPlan||accion==="inscribirse"))) && (
                <form action={comprarCurso}>{precio&&<input type="hidden" name="precio_visto" value={firmaPrecio(precio.cobro)} />}<input type="hidden" name="curso_id" value={c.id} /><input type="hidden" name="ruta" value={ruta} /><BotonEnvio className="w-full" textoCargando="Abriendo pago…">{cobrosDePrueba?"Probar compra del curso completo":"Comprar curso completo"}</BotonEnvio></form>
              )}
              {(accion === "suscribirse" || (accion === "comprar" && c.modelo_acceso === "pago_unico_o_suscripcion")) && (
                <BotonLink href="/planes" variante="secundario" className="w-full">Ver planes con catálogo incluido</BotonLink>
              )}
            </div>
            {fechas.length > 0 && (
              <dl className="mt-4 space-y-1.5 border-t border-borde pt-4 text-sm">
                {fechas.map(([k, v]) => <div key={k} className="flex gap-3"><dt className="w-16 flex-none text-suave">{k}</dt><dd className="min-w-0 font-medium [overflow-wrap:anywhere]">{v}</dd></div>)}
              </dl>
            )}
            {consulta && <a href={consulta} target="_blank" rel="noopener noreferrer" className="mt-4 flex min-h-11 items-center justify-center rounded-lg border border-borde px-4 text-sm font-medium">Consultar por WhatsApp</a>}
            {precio && <div className="mt-3"><QuienVende datos={ac.datos_vendedor} academia={ac.nombre} /></div>}
            <ul className="mt-4 space-y-1 text-sm text-suave">
              <li>• {modulos?.length ?? 0} {modulos?.length === 1 ? "módulo" : "módulos"} · {c.desbloqueo_secuencial?"Avanzás al completar los requisitos":"Todas las clases disponibles desde el inicio"}</li>
              {c.emite_certificado&&<li>• Certificado verificable al completar</li>}
              {(vivos?.length ?? 0) > 0 && <li>• Clases en vivo dentro del curso</li>}
            </ul>
          </Tarjeta>
        </div>
      </section>

      <div>
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-[1fr_340px]">
          <div className="min-w-0 space-y-10">
            <EnNumeros modulos={modulos?.length ?? 0} requisitos={(requisitos ?? []).map((r) => r.tipo)} certificado={c.emite_certificado} />
            {c.descripcion && <div className="whitespace-pre-line leading-relaxed">{c.descripcion}</div>}
            <ParaQuien ficha={ficha} />
            <Seccion titulo="Temario">
              <ol className="space-y-2">
                {(modulos ?? []).map((m) => (
                  <li key={m.id} className="rounded-xl border border-borde bg-tarjeta p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium"><span className="mr-2 text-suave">{m.orden}.</span>{m.titulo}</p>
                      {m.es_vista_previa && <Etiqueta color="azul">Vista previa</Etiqueta>}
                    </div>
                    {m.descripcion && <p className="mt-1 text-sm text-suave">{m.descripcion}</p>}
                    {(reqPorModulo.get(m.id)?.length ?? 0) > 0 && (
                      <p className="mt-2 flex flex-wrap gap-1.5">{[...new Set(reqPorModulo.get(m.id))].map((t) => <Etiqueta key={t}>{ETIQUETA_REQ[t]}</Etiqueta>)}</p>
                    )}
                  </li>
                ))}
              </ol>
            </Seccion>
            <AntesDeEmpezar ficha={ficha} />
            {instructor && <QuienEnsena docente={instructor} />}
            {mentoria && instructor?.id !== user?.id && <TarjetaMentoria oferta={mentoria} compacta />}
            <Opiniones curso={c.id} ruta={ruta} usuario={user?.id} valoracion={valoracion} error={uno(sp.error_opinion)} ok={uno(sp.ok_opinion)} />
            <p className="flex flex-wrap gap-x-6"><Link href="/ayuda" className="enlace-denunciar inline-flex items-center">Ayuda y devoluciones</Link>{instructor?.id !== user?.id && <Denunciar className="enlace-denunciar" texto="Denunciar este curso" tipo="curso" id={c.id} />}</p>
          </div>
          {(vivos?.length ?? 0) > 0 && (
            <aside>
              <h2 className="font-display text-xl font-semibold">Próximos vivos</h2>
              <ul className="mt-4 space-y-2 text-sm">
                {vivos!.map((v) => (
                  <li key={v.id} className="rounded-xl border border-borde bg-tarjeta p-3">
                    <p className="font-medium">{v.titulo}</p>
                    <p className="text-suave">{new Date(v.inicia_en).toLocaleString("es-UY", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Montevideo" })}</p>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>
        {accion !== "ir_al_aula" && (
          <div className="barra-compra">
            <p className="min-w-0 truncate font-semibold">{precio?.texto ?? precioTexto(c)}</p>
            <a href="#inscribirme" className="inline-flex min-h-11 flex-none items-center rounded-lg bg-primario px-5 text-sm font-medium text-sobre-primario">{accion === "suscribirse" ? "Ver cómo sumarme" : "Quiero este curso"}</a>
          </div>
        )}
      </div>
    </ProveedorTema>
  );
}

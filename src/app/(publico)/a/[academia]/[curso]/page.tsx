import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { jsonLd, metadatosPublicos } from "@/lib/seo";
import { comprarCurso, inscribirme } from "@/acciones/inscripciones";
import {env} from "@/lib/env";
import {precioCurso} from "@/lib/precios";
import {firmaPrecio} from "@/dominio/local";
import { precioTexto } from "@/componentes/catalogo/TarjetaCurso";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { ProveedorTema, type Tema } from "@/componentes/tema/ProveedorTema";
import { BotonLink, Etiqueta, MensajeError, Tarjeta } from "@/componentes/ui/basicos";
import { accionDeAcceso, type ModeloAcceso } from "@/dominio/acceso/puede-acceder";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { NIVELES } from "@/lib/tipos";
import { conBase } from "@/lib/rutas";

const ETIQUETA_REQ: Record<string, string> = { quiz: "Quiz", entrega_multimedia: "Entrega de práctica", asistencia_vivo: "Clase en vivo", revision_docente: "Revisión docente" };

const cargar = cache(async (academia: string, slug: string) => {
  const supabase = await crearClienteServidor();
  return (await supabase
    .from("cursos")
    .select("id, titulo, subtitulo, descripcion, portada_url, nivel, modelo_acceso, precio_centavos, moneda, beneficios_compra, desbloqueo_secuencial, emite_certificado, estado, academias!inner(slug, nombre, tema, verificada), rubros(*), perfiles:instructor_id(nombre, avatar_url, puntos_reputacion)")
    .eq("slug", slug)
    .eq("academias.slug", academia)
    .maybeSingle()).data;
});

export async function generateMetadata({ params }: PageProps<"/a/[academia]/[curso]">): Promise<Metadata> {
  const { academia, curso } = await params;
  const c = await cargar(academia, curso);
  if (!c) return {};
  const nombre = (c.academias as unknown as { nombre: string }).nombre;
  return { ...metadatosPublicos({ titulo: `${c.titulo}, con ${nombre}`, descripcion: c.subtitulo || c.descripcion || `Curso de ${nombre} en PulsoLook.`, ruta: `/a/${academia}/${curso}`, imagen: c.portada_url }), ...(c.estado !== "publicado" ? { robots: { index: false } } : {}) };
}

export default async function FichaCurso({ params, searchParams }: PageProps<"/a/[academia]/[curso]">) {
  const { academia, curso: slug } = await params;
  const sp = await searchParams;
  const supabase = await crearClienteServidor();
  const c = await cargar(academia, slug);
  if (!c) notFound();

  const [{ data: auth }, { data: modulos }, { data: requisitos }, { data: vivos }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("modulos").select("id, orden, titulo, descripcion, es_vista_previa").eq("curso_id", c.id).eq("publicado", true).order("orden"),
    supabase.from("requisitos_modulo").select("modulo_id, tipo, modulos!inner(curso_id)").eq("modulos.curso_id", c.id),
    supabase.from("sesiones_vivo").select("id, titulo, inicia_en").eq("curso_id", c.id).eq("estado", "programada").gte("inicia_en", new Date().toISOString()).order("inicia_en").limit(3),
  ]);
  const precio = ["pago_unico","pago_unico_o_suscripcion"].includes(c.modelo_acceso)?await precioCurso(c):null;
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
  const ac = c.academias as unknown as { slug: string; nombre: string; tema: Tema; verificada: boolean };
  const instructor = c.perfiles as unknown as { nombre: string; puntos_reputacion: number } | null;
  const accion = accionDeAcceso(c.modelo_acceso as ModeloAcceso, { inscripto, tieneSuscripcion, logueado: Boolean(user) });
  const ruta = `/a/${academia}/${slug}`;
  const portada = c.portada_url || (c.rubros as unknown as { imagen_url?: string | null } | null)?.imagen_url;
  const reqPorModulo = new Map<string, string[]>();
  (requisitos ?? []).forEach((r) => reqPorModulo.set(r.modulo_id, [...(reqPorModulo.get(r.modulo_id) ?? []), r.tipo]));
  const error = typeof sp.error === "string" ? sp.error : undefined;

  return (
    <ProveedorTema tema={ac.tema}>
      {c.estado === "publicado" && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@type": "Course", name: c.titulo, description: (c.subtitulo || c.descripcion || c.titulo).slice(0, 500), inLanguage: "es", provider: { "@type": "Organization", name: ac.nombre } }) }} />}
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
            {instructor && <p className="mt-4 text-sm opacity-80">Con {instructor.nombre} · ★ {instructor.puntos_reputacion}</p>}
            {c.estado !== "publicado" && <p className="mt-3"><Etiqueta color="ambar">Vista previa: {c.estado.replace("_", " ")}</Etiqueta></p>}
          </div>
          <Tarjeta className="self-start p-5 text-texto">
            {precio&&<p className="mb-2 text-sm font-semibold">Curso completo · Pago único</p>}<p className="text-2xl font-semibold">{precio?.texto??precioTexto(c)}</p>{precio?.cambio&&<a className="block mt-2 text-xs underline" target="_blank" rel="noreferrer" href="https://www.exchangerate-api.com">Cambio de referencia · ExchangeRate-API</a>}
            {precio&&<div className="my-4 text-sm space-y-2">
              {env.PROVEEDOR_PAGOS==="demo"&&<p>Pago de prueba. No se realizará ningún cargo.</p>}<p>Incluye todas las clases del curso. Sin mensualidad ni cargos por clase.</p>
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
                <form action={comprarCurso}>{precio&&<input type="hidden" name="precio_visto" value={firmaPrecio(precio.cobro)} />}<input type="hidden" name="curso_id" value={c.id} /><input type="hidden" name="ruta" value={ruta} /><BotonEnvio className="w-full" textoCargando="Abriendo pago…">{env.PROVEEDOR_PAGOS==="demo"?"Probar compra del curso completo":"Comprar curso completo"}</BotonEnvio></form>
              )}
              {(accion === "suscribirse" || (accion === "comprar" && c.modelo_acceso === "pago_unico_o_suscripcion")) && (
                <BotonLink href="/planes" variante="secundario" className="w-full">Ver planes con catálogo incluido</BotonLink>
              )}
            </div>
            <ul className="mt-4 space-y-1 text-sm text-suave">
              <li>• {modulos?.length ?? 0} módulos · {c.desbloqueo_secuencial?"Avanzás al completar los requisitos":"Todas las clases disponibles desde el inicio"}</li>
              {c.emite_certificado&&<li>• Certificado verificable al completar</li>}
              {(vivos?.length ?? 0) > 0 && <li>• Clases en vivo dentro del curso</li>}
            </ul>
          </Tarjeta>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-[1fr_340px]">
        <div>
          {c.descripcion && <div className="mb-8 whitespace-pre-line leading-relaxed">{c.descripcion}</div>}
          <h2 className="font-display text-xl font-semibold">Temario</h2>
          <ol className="mt-4 space-y-2">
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
    </ProveedorTema>
  );
}

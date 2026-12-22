import Link from "@/componentes/ui/Enlace";
import { activarFounderPass } from "@/acciones/creador";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { env } from "@/lib/env";
import { Avisos } from "@/componentes/creador/Avisos";
import { contextoCreador, primerValor } from "@/componentes/creador/contexto";
import { BotonLink, Encabezado, Etiqueta, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";
import { porcentajeComision } from "@/dominio/planes/limites";
import { normalizarVendedor } from "@/dominio/vendedor";

interface Saldo { moneda: string; retenido_centavos: number; disponible_centavos: number; liquidado_centavos: number }

export default async function PanelResumen({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { supabase, academias, academia } = await contextoCreador(primerValor(sp.academia));

  if (!academia) {
    return (
      <>
        <Encabezado titulo="Empezá a enseñar" subtitulo="Creá tu academia para publicar cursos, revisar entregas y dar clases en vivo." />
        <Vacio titulo="Todavía no tenés una academia" texto="Es tu espacio de marca: ahí viven tus cursos y tu equipo." accion={<div className="flex flex-wrap justify-center gap-2"><BotonLink href="/panel/academia/nueva">Crear mi academia</BotonLink><BotonLink variante="secundario" href="/guia-docente">Cómo se arma un curso</BotonLink></div>} />
      </>
    );
  }

  const { data: cursos } = await supabase.from("cursos").select("id, estado").eq("academia_id", academia.id);
  const idsCursos = (cursos ?? []).map((c) => c.id as string);
  const publicados = (cursos ?? []).filter((c) => c.estado === "publicado").length;
  const [{ count: alumnos }, { count: pendientes }, { data: saldos }] = await Promise.all([
    idsCursos.length
      ? supabase.from("inscripciones").select("id", { count: "exact", head: true }).in("curso_id", idsCursos).eq("estado", "activa")
      : Promise.resolve({ count: 0 }),
    supabase
      .from("entregas")
      .select("id, requisitos_modulo!inner(modulos!inner(cursos!inner(academia_id)))", { count: "exact", head: true })
      .eq("estado", "pendiente")
      .eq("requisitos_modulo.modulos.cursos.academia_id", academia.id),
    supabase.from("saldos_academia").select("moneda, retenido_centavos, disponible_centavos, liquidado_centavos").eq("academia_id", academia.id),
  ]);

  const { data: pase, error: sinPases } = await supabase.from("pases_fundador").select("termina_en").eq("academia_id", academia.id).maybeSingle();
  const { data: legal, error: sinColumna } = await supabase.from("academias").select("datos_vendedor").eq("id", academia.id).maybeSingle();
  const faltanDatos = !sinColumna && academia.rol === "propietario" && !normalizarVendedor(legal?.datos_vendedor);
  const ofrecerPase = !pase && !sinPases && env.FOUNDER_PASS === "1" && academia.rol === "propietario";
  const plan = academia.plan;
  const limites = [
    ["Cursos publicados", `${publicados} / ${plan.max_cursos_publicados ?? "∞"}`],
    ["Docentes", String(plan.max_instructores)],
    ["Capacidad de vivos", plan.max_participantes_vivo ? `${plan.max_participantes_vivo} personas` : "No incluye"],
    ["Grabación de vivos", plan.grabacion_vivos ? "Sí" : "No"],
    ["Marca personalizada", plan.marca_personalizada ? "Sí" : "No"],
    ["Destacado en catálogo", plan.destacado_catalogo ? "Sí" : "No"],
  ];

  return (
    <>
      <Encabezado
        titulo={academia.nombre}
        subtitulo={academia.verificada ? "Academia verificada" : "Tus cursos pasan por revisión antes de publicarse"}
        accion={
          <div className="flex flex-wrap gap-2">
            <BotonLink variante="secundario" href={`/panel/vivos?academia=${academia.id}`}>Transmitir en vivo</BotonLink>
            <BotonLink variante="secundario" href={`/a/${academia.slug}`}>Ver vitrina</BotonLink>
            <BotonLink href={`/panel/cursos/armar?academia=${academia.id}`}>Armar un curso</BotonLink>
          </div>
        }
      />
      <Avisos sp={sp} />

      {academias.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {academias.map((a) => (
            <Link key={a.id} href={`/panel?academia=${a.id}`} className={`rounded-full border px-3 py-1 text-sm ${a.id === academia.id ? "border-primario bg-primario text-sobre-primario" : "border-borde"}`}>
              {a.nombre}
            </Link>
          ))}
        </div>
      )}

      {faltanDatos && (
        <Tarjeta className="mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="min-w-0 flex-1 basis-64"><p className="font-semibold">Faltan tus datos como vendedor</p><p className="mt-1 text-sm text-suave">La ley pide que quien compra sepa a quién le compra. Son cuatro datos y se cargan una sola vez.</p></div>
          <BotonLink href={`/panel/academia/${academia.id}/vendedor`}>Completar</BotonLink>
        </Tarjeta>
      )}

      {(pase || ofrecerPase) && (
        <Tarjeta className="mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="font-semibold text-oro">Founder Pass</p>
            <p className="mt-1 text-sm text-suave">
              {!pase ? "Activá 3 meses sin costo fijo para tu academia."
                : Date.parse(pase.termina_en) > new Date().getTime() ? `Sin costo fijo hasta el ${new Date(pase.termina_en).toLocaleDateString("es-UY", { dateStyle: "long", timeZone: "America/Montevideo" })}.`
                : "Tu período sin costo fijo terminó. No se cobra nada automáticamente: elegí un plan para seguir."}
            </p>
          </div>
          {ofrecerPase
            ? <form action={activarFounderPass}><input type="hidden" name="academia_id" value={academia.id} /><BotonEnvio textoCargando="Activando…">Activar Founder Pass</BotonEnvio></form>
            : <BotonLink variante="secundario" href="/planes">Comparar planes</BotonLink>}
        </Tarjeta>
      )}

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {[
          ["Cursos", idsCursos.length, "/panel/cursos"],
          ["Alumnos inscriptos", alumnos ?? 0, "/panel/cursos"],
          ["Entregas por revisar", pendientes ?? 0, "/panel/entregas"],
        ].map(([t, n, href]) => (
          <Link key={t as string} href={href as string}>
            <Tarjeta className="h-full p-3 transition hover:border-stone-400 sm:p-5">
              <p className="text-xs text-suave sm:text-sm">{t}</p>
              <p className="mt-1 text-3xl font-semibold">{n}</p>
            </Tarjeta>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Tarjeta className="p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-suave">Tu plan</p>
              <p className="mt-1 text-xl font-semibold">{plan.nombre}</p>
            </div>
            <Etiqueta color="ambar">Comisión {porcentajeComision(plan)}</Etiqueta>
          </div>
          <dl className="mt-4 divide-y divide-borde text-sm">
            {limites.map(([k, v]) => (
              <div key={k} className="flex justify-between py-2">
                <dt className="text-suave">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-suave">Con <Link className="underline" href="/panel/enlace">tu enlace</Link> pagás menos comisión y tus alumnos tienen descuento.</p>
          <BotonLink href="/planes" variante="secundario" className="mt-4 w-full">Mejorar plan y bajar comisión</BotonLink>
        </Tarjeta>

        <Tarjeta className="p-6">
          <div className="flex items-start justify-between">
            <p className="text-sm text-suave">Saldo</p>
            <Link href="/panel/ingresos" className="text-sm underline">Ver billetera</Link>
          </div>
          {(saldos as Saldo[] | null)?.length ? (
            <div className="mt-3 space-y-4">
              {(saldos as Saldo[]).map((s) => (
                <div key={s.moneda} className="grid grid-cols-3 gap-2 text-sm">
                  <div><p className="text-suave">Disponible</p><p className="text-lg font-semibold">{formatearMonto({ centavos: Number(s.disponible_centavos), moneda: s.moneda })}</p></div>
                  <div><p className="text-suave">Retenido</p><p className="text-lg">{formatearMonto({ centavos: Number(s.retenido_centavos), moneda: s.moneda })}</p></div>
                  <div><p className="text-suave">Cobrado</p><p className="text-lg">{formatearMonto({ centavos: Number(s.liquidado_centavos), moneda: s.moneda })}</p></div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-suave">Todavía no tenés ventas. Cuando vendas un curso vas a ver acá tu saldo (queda retenido unos días por posibles reembolsos).</p>
          )}
        </Tarjeta>
      </div>
      <Tarjeta className="mt-6 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="font-semibold">Invitá alumnos y colegas</p>
          <p className="mt-1 text-sm text-suave">Con tu enlace sumás puntos y aparecés entre las personas recomendadas.</p>
        </div>
        <BotonLink variante="secundario" href="/invitar">Ver mi enlace</BotonLink>
      </Tarjeta>
    </>
  );
}

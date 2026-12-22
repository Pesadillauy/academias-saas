import Link from "@/componentes/ui/Enlace";
import { elegirPlusFundador, pagarPromocion } from "@/acciones/publicidad";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";
import { Boton, BotonLink, Campo, Encabezado, Etiqueta, Input, MensajeError, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { firmaPrecio, importe } from "@/dominio/local";
import { aCentavos, quedanLugares, type Lugar } from "@/dominio/publicidad";
import { cobrosDePrueba } from "@/lib/env";
import { precioCurso } from "@/lib/precios";
import { reglasPublicidad, resultadosPublicidad } from "@/lib/publicidad";

export const metadata = { title: "Publicidad" };

interface Fila { id: string; curso_id: string | null; origen: "pago" | "fundador"; monto_diario_centavos: number | null; estado: string; termina_en: string | null; cursos: { titulo: string } | null }
const fecha = (f: string) => new Date(f).toLocaleDateString("es-UY", { dateStyle: "long", timeZone: "America/Montevideo" });

export default async function PublicidadPanel({ searchParams }: PageProps<"/panel/publicidad">) {
  const sp = await searchParams;
  const { supabase, academia, academias } = await contextoConAcademia(primerValor(sp.academia));
  const reglas = await reglasPublicidad();
  const encabezado = <><Encabezado titulo="Publicidad" subtitulo="Promocioná tu curso o tu academia y llegá a más gente. Tu anuncio aparece más veces en PulsoLook, sobre todo ante quienes se interesan por tu rubro." /><Avisos sp={sp} /></>;
  if (!reglas) return <>{encabezado}<Vacio titulo="La publicidad todavía no está disponible" texto="Estamos terminando de activarla." /></>;

  const [{ data: cs }, { data: ps }, { data: lg }, resultados] = await Promise.all([
    supabase.from("cursos").select("id, titulo").eq("academia_id", academia.id).eq("estado", "publicado").order("titulo"),
    supabase.from("promociones").select("id, curso_id, origen, monto_diario_centavos, estado, termina_en, cursos(titulo)").eq("academia_id", academia.id).neq("estado", "pendiente").order("creado_en", { ascending: false }).limit(50),
    supabase.rpc("puja_publicidad"),
    resultadosPublicidad(academia.id),
  ]);
  const cursos = (cs ?? []) as { id: string; titulo: string }[];
  const lugares = ((lg ?? []) as Lugar[]).map((l) => ({ ...l, peso: Number(l.peso) }));
  const ahora = new Date().getTime();
  const filas = ((ps ?? []) as unknown as Fila[]).map((p) => ({ ...p, vigente: p.estado === "activa" && Date.parse(p.termina_en!) > ahora }));
  const plus = filas.find((p) => p.origen === "fundador" && p.vigente);
  const $ = (centavos: number) => importe({ centavos: Number(centavos), moneda: reglas.moneda });
  const propietario = academia.rol === "propietario";

  const pedido = primerValor(sp.curso);
  const cursoId = cursos.find((c) => c.id === pedido)?.id ?? null;
  const objetivo = { academia_id: academia.id, curso_id: cursoId };
  const titulo = cursos.find((c) => c.id === cursoId)?.titulo ?? academia.nombre;
  const diario = sp.diario === undefined ? null : aCentavos(primerValor(sp.diario)!);
  const dias = Number(primerValor(sp.dias));
  const problema = sp.diario === undefined ? null
    : diario === null || diario < reglas.minimo_diario_centavos || diario > reglas.maximo_diario_centavos ? `El monto por día va de ${$(reglas.minimo_diario_centavos)} a ${$(reglas.maximo_diario_centavos)}.`
    : !Number.isInteger(dias) || dias < reglas.dias_minimos || dias > reglas.dias_maximos ? `La duración va de ${reglas.dias_minimos} a ${reglas.dias_maximos} días.`
    : !quedanLugares(lugares, reglas, objetivo) ? "No quedan lugares libres por ahora. Probá más adelante." : null;
  const precio = diario !== null && !problema ? await precioCurso({ precio_centavos: diario * dias, moneda: reglas.moneda }) : null;
  const opciones = <>{cursos.map((c) => <option key={c.id} value={c.id}>Curso: {c.titulo}</option>)}<option value="academia">Mi academia: {academia.nombre}</option></>;

  return (
    <>
      {encabezado}
      {academias.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {academias.map((a) => <Link key={a.id} href={`/panel/publicidad?academia=${a.id}`} aria-current={a.id === academia.id ? "page" : undefined} className={`rounded-full border px-3 py-1 text-sm ${a.id === academia.id ? "border-primario bg-primario text-sobre-primario" : "border-borde"}`}>{a.nombre}</Link>)}
        </div>
      )}

      {plus && (
        <Tarjeta className="mb-6 p-5">
          <p className="font-semibold text-oro">Tu lugar gratis por ser de los primeros</p>
          <p className="mt-1 text-sm text-suave">Aparecés promocionado sin pagar hasta el {fecha(plus.termina_en!)}. Rinde como una inversión de {$(reglas.fundador_equivale_centavos)} por día. Si se ocupan todos los lugares, los anuncios pagos tienen prioridad.</p>
          {propietario && (
            <form action={elegirPlusFundador} className="mt-4 flex flex-wrap items-end gap-3">
              <input type="hidden" name="academia" value={academia.id} />
              <div className="min-w-0 flex-1"><Campo etiqueta="Qué se muestra"><Selector key={plus.curso_id} name="curso" defaultValue={plus.curso_id ?? "academia"}>{opciones}</Selector></Campo></div>
              <BotonEnvio variante="secundario">Guardar</BotonEnvio>
            </form>
          )}
        </Tarjeta>
      )}

      {cursos.length === 0 ? <Vacio titulo="Primero publicá un curso" texto="Cuando tengas un curso publicado vas a poder promocionarlo." accion={<BotonLink href={`/panel/cursos?academia=${academia.id}`}>Ir a mis cursos</BotonLink>} />
        : !reglas.venta_activa ? <Vacio titulo="La venta de publicidad está pausada" texto="Lo que ya está activo se sigue mostrando hasta su fecha." />
        : !propietario ? <Vacio titulo="Solo quien es propietario de la academia puede pagar publicidad" />
        : (
          <div className="grid gap-6 lg:grid-cols-2">
            <Tarjeta className="p-5">
              <h2 className="font-semibold">{precio ? "Cambiar" : "Promocionar"}</h2>
              <form method="get" className="mt-4 space-y-4">
                <input type="hidden" name="academia" value={academia.id} />
                <Campo etiqueta="Qué querés promocionar"><Selector name="curso" defaultValue={cursoId ?? (pedido === "academia" ? "academia" : cursos[0].id)}>{opciones}</Selector></Campo>
                <Campo etiqueta={`Cuánto invertís por día (${reglas.moneda})`} ayuda={`Desde ${$(reglas.minimo_diario_centavos)}. Con más inversión, tu anuncio aparece más veces.`}>
                  <Input name="diario" inputMode="decimal" required defaultValue={primerValor(sp.diario) ?? String(reglas.minimo_diario_centavos / 100)} />
                </Campo>
                <Campo etiqueta="Cuántos días" ayuda={`De ${reglas.dias_minimos} a ${reglas.dias_maximos} días.`}>
                  <Input name="dias" type="number" required min={reglas.dias_minimos} max={reglas.dias_maximos} defaultValue={primerValor(sp.dias) ?? Math.min(Math.max(7, reglas.dias_minimos), reglas.dias_maximos)} />
                </Campo>
                <MensajeError mensaje={problema} />
                <Boton variante={precio ? "secundario" : "primario"} className="w-full">Ver el total</Boton>
              </form>
            </Tarjeta>

            {precio && diario !== null && (
              <Tarjeta className="order-first p-5 lg:order-none">
                <h2 className="font-semibold">Revisá y pagá</h2>
                <p className="mt-4 text-3xl font-semibold">{precio.texto}</p>
                <p className="mt-1 text-sm text-suave">Tu anuncio empieza a aparecer apenas se confirma el pago. PulsoLook lo va ubicando según a quién le interesa y cómo responde la gente, así que su lugar puede ir cambiando.</p>
                <dl className="mt-4 divide-y divide-borde text-sm">
                  <div className="flex justify-between gap-4 py-2"><dt className="text-suave">Se muestra</dt><dd className="min-w-0 break-words text-right font-medium">{titulo}</dd></div>
                  <div className="flex justify-between gap-4 py-2"><dt className="text-suave">Duración</dt><dd className="text-right font-medium">{dias} días desde que se confirma el pago</dd></div>
                  <div className="flex justify-between gap-4 py-2"><dt className="text-suave">Inversión por día</dt><dd className="text-right font-medium">{$(diario)}</dd></div>
                </dl>
                <p className="mt-3 text-sm text-suave">Se paga una sola vez y no se renueva. No se descuenta de tu billetera.</p>
                <form action={pagarPromocion} className="mt-4">
                  <input type="hidden" name="academia" value={academia.id} />
                  <input type="hidden" name="curso" value={cursoId ?? "academia"} />
                  <input type="hidden" name="diario_centavos" value={diario} />
                  <input type="hidden" name="dias" value={dias} />
                  <input type="hidden" name="moneda" value={reglas.moneda} />
                  <input type="hidden" name="precio_visto" value={firmaPrecio(precio.cobro)} />
                  <BotonEnvio className="w-full" textoCargando="Abriendo el pago…">Pagar {importe(precio.cobro)}</BotonEnvio>
                </form>
                {cobrosDePrueba && <p className="mt-3 text-sm font-medium">Modo de prueba: no se cobra dinero real.</p>}
              </Tarjeta>
            )}
          </div>
        )}

      <h2 className="mb-3 mt-10 font-semibold">Tus promociones</h2>
      {resultados.length > 0 && <p className="-mt-2 mb-3 text-sm text-suave">Los resultados son de los últimos 30 días. Contamos a cada persona con cuenta una vez por día.</p>}
      <div className="space-y-2">
        {filas.length === 0 && <Vacio titulo="Todavía no promocionaste nada" />}
        {filas.map((p) => {
          const enPagina = p.vigente && lugares.some((l) => l.academia_id === academia.id && l.curso_id === p.curso_id);
          const r = p.vigente ? resultados.find((x) => x.curso_id === p.curso_id) : undefined;
          return (
            <Tarjeta key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div className="min-w-0">
                <p className="break-words font-medium">{p.cursos?.titulo ?? academia.nombre}</p>
                <p className="text-suave">{p.origen === "fundador" ? "Gratis por ser de los primeros" : `${$(p.monto_diario_centavos!)} por día`}{p.termina_en && ` · hasta el ${fecha(p.termina_en)}`}</p>
                {r && <p className="mt-1">{r.vistas === 1 ? "Se vio 1 vez" : `Se vio ${r.vistas} veces`} · {r.toques === 1 ? "1 toque" : `${r.toques} toques`}</p>}
              </div>
              {enPagina ? <Etiqueta color="verde">En la página</Etiqueta> : <Etiqueta>{p.vigente ? "Vuelve cuando haya lugar" : p.estado === "retirada" ? "Retirada" : p.estado === "reembolsada" ? "Reembolsada" : "Terminada"}</Etiqueta>}
            </Tarjeta>
          );
        })}
      </div>
    </>
  );
}

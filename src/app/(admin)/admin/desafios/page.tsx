import Link from "@/componentes/ui/Enlace";
import { administrarDesafio, guardarDesafio } from "@/acciones/desafios";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { AreaTexto, Campo, Encabezado, Etiqueta, Input, Selector, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { cuantos, faseDesafio, fechasDe, resumenFase, semanaSugerida, type FaseDesafio } from "@/dominio/desafios";
import { listarRubros } from "@/lib/catalogo";
import { ganadores, listarDesafios, type DesafioConRubro } from "@/lib/desafios";
import type { Rubro } from "@/lib/tipos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Desafíos" };

const FASES: Record<FaseDesafio, [string, "stone" | "verde" | "ambar" | "rojo" | "azul"]> = {
  recuento: ["Por definir", "ambar"], abierto: ["Abierto", "verde"], votacion: ["Solo votación", "azul"], proximo: ["Programado", "stone"], finalizado: ["Terminado", "stone"], cancelado: ["Cancelado", "rojo"],
};
const ORDEN = Object.keys(FASES) as FaseDesafio[];

export default async function DesafiosAdmin({ searchParams }: PageProps<"/admin/desafios">) {
  const sp = await searchParams;
  const db = await crearClienteServidor();
  const [todos, rubros] = await Promise.all([listarDesafios(db), listarRubros()]);
  const ahora = new Date().getTime();
  const conFase = todos.map((d) => ({ d, fase: faseDesafio(d, ahora) }));
  const vigentes = conFase.filter((x) => !["finalizado", "cancelado"].includes(x.fase)).sort((a, b) => ORDEN.indexOf(a.fase) - ORDEN.indexOf(b.fase) || Date.parse(a.d.empieza_en) - Date.parse(b.d.empieza_en));
  const pasados = conFase.filter((x) => ["finalizado", "cancelado"].includes(x.fase));
  const premios = await ganadores(db, pasados.map((x) => x.d.id));
  return (
    <>
      <Encabezado titulo="Desafíos" subtitulo="Proponés una consigna, la gente presenta su trabajo y vota. Al terminar, el resultado se publica solo. Si hay votos dudosos que cambian al ganador, o una denuncia sobre su trabajo, espera tu decisión." />
      <Avisos sp={sp} />
      <Tarjeta className="mb-8 p-5"><details open={!vigentes.length}><summary className="cursor-pointer font-semibold">Crear un desafío</summary>
        <Formulario rubros={rubros} fechas={semanaSugerida(ahora, vigentes.map((x) => x.d.termina_en))} />
      </details></Tarjeta>
      <div className="space-y-3">
        {vigentes.length === 0 && <Vacio titulo="No hay desafíos programados" />}
        {vigentes.map(({ d, fase }) => (
          <Tarjeta key={d.id} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0"><Link className="break-words font-semibold hover:underline" href={`/desafios/${d.id}`}>{d.titulo}</Link><p className="text-sm text-suave">{d.rubro?.nombre ?? "Todos los rubros"}. {resumenFase(d, ahora)}</p></div>
              <Etiqueta color={FASES[fase][1]}>{FASES[fase][0]}</Etiqueta>
            </div>
            {fase !== "proximo" && <Revision d={d} fase={fase} />}
            <details className="mt-3 text-sm"><summary className="cursor-pointer text-suave">Editar o cancelar</summary>
              <Formulario rubros={rubros} d={d} fechas={fechasDe(d)} />
              <div className="mt-4 border-t border-borde pt-4"><p className="mb-2 text-suave">Cancelar no se puede deshacer. Los trabajos siguen publicados.</p><Accion desafio={d.id} accion="cancelar">Cancelar este desafío</Accion></div>
            </details>
          </Tarjeta>
        ))}
      </div>
      {pasados.length > 0 && <><h2 className="mb-3 mt-10 font-semibold">Anteriores</h2><div className="space-y-2">{pasados.map(({ d, fase }) => {
        const g = premios.get(d.id);
        return <Tarjeta key={d.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"><Link className="font-medium hover:underline" href={`/desafios/${d.id}`}>{d.titulo}</Link><span className="text-suave">{fase === "cancelado" ? "Cancelado" : g ? `Ganó ${g.nombre} con ${cuantos(g.votos, "voto", "votos")}` : "Sin ganador"}</span></Tarjeta>;
      })}</div></>}
    </>
  );
}

function Formulario({ rubros, d, fechas }: { rubros: Rubro[]; d?: DesafioConRubro; fechas: ReturnType<typeof fechasDe> }) {
  return (
    <form action={guardarDesafio} className="mt-4 grid gap-4 sm:grid-cols-3">
      {d && <input type="hidden" name="id" value={d.id} />}
      <div className="sm:col-span-2"><Campo etiqueta="Título"><Input name="titulo" required minLength={3} maxLength={80} defaultValue={d?.titulo} placeholder="El mejor degradado" /></Campo></div>
      <Campo etiqueta="Rubro"><Selector name="rubro_id" defaultValue={d?.rubro_id ?? ""}><option value="">Todos los rubros</option>{rubros.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</Selector></Campo>
      <div className="sm:col-span-3"><Campo etiqueta="Qué hay que hacer"><AreaTexto name="consigna" required minLength={10} maxLength={600} defaultValue={d?.consigna} placeholder="Subí tu degradado más prolijo. Que se vean bien la transición y el contorno." /></Campo></div>
      <Campo etiqueta="Empieza"><Input type="date" name="empieza" required defaultValue={fechas.empieza} /></Campo>
      <Campo etiqueta="Último día para participar"><Input type="date" name="envios" required defaultValue={fechas.envios} /></Campo>
      <Campo etiqueta="Último día para votar"><Input type="date" name="termina" required defaultValue={fechas.termina} /></Campo>
      <div className="sm:col-span-3"><BotonEnvio>{d ? "Guardar cambios" : "Programar desafío"}</BotonEnvio></div>
    </form>
  );
}

function Accion({ desafio, trabajo, accion, principal, children }: { desafio: string; trabajo?: string; accion: string; principal?: boolean; children: React.ReactNode }) {
  return <form action={administrarDesafio}><input type="hidden" name="desafio" value={desafio} />{trabajo && <input type="hidden" name="trabajo" value={trabajo} />}<input type="hidden" name="accion" value={accion} /><BotonEnvio variante={principal ? "primario" : "secundario"} textoCargando="…">{children}</BotonEnvio></form>;
}

interface FilaRevision { trabajo: string; autor: string; nombre: string; descalificada: boolean; votos: number; dudosos: number; anulados: number; denunciado: boolean }

/** Votos de cada trabajo, solo para administración. */
async function Revision({ d, fase }: { d: DesafioConRubro; fase: FaseDesafio }) {
  const { data } = await (await crearClienteServidor()).rpc("desafio_revision", { p_desafio: d.id });
  const filas = (data ?? []) as FilaRevision[];
  return (
    <div className="mt-4 text-sm">
      {fase === "recuento" && <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-borde p-3"><p>Revisá los votos dudosos y las denuncias, y después publicá el resultado.</p><Accion desafio={d.id} accion="publicar" principal>Publicar resultado</Accion></div>}
      {!filas.length ? <p className="text-suave">Todavía no hay trabajos presentados.</p> : <ul className="divide-y divide-borde">{filas.map((f) => (
        <li key={f.trabajo} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <Link className="font-medium hover:underline" href={"/trabajo/" + f.trabajo}>{f.nombre || "Miembro"}</Link>
            <p className="text-suave">{f.descalificada ? "Fuera del desafío" : cuantos(f.votos, "voto", "votos")}{f.dudosos > 0 && <strong className="text-amber-400">, {cuantos(f.dudosos, "dudoso", "dudosos")}</strong>}{f.anulados > 0 && `, ${cuantos(f.anulados, "anulado", "anulados")}`}{f.denunciado && <strong className="text-red-400">, con una denuncia sin resolver</strong>}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {f.dudosos > 0 && <Accion desafio={d.id} trabajo={f.trabajo} accion="anular">Anular dudosos</Accion>}
            {f.anulados > 0 && <Accion desafio={d.id} trabajo={f.trabajo} accion="restituir">Volver a contar anulados</Accion>}
            <Accion desafio={d.id} trabajo={f.trabajo} accion={f.descalificada ? "readmitir" : "descalificar"}>{f.descalificada ? "Volver a admitir" : "Dejar fuera"}</Accion>
          </div>
        </li>
      ))}</ul>}
      {filas.some((f) => f.dudosos) && <p className="mt-2 text-suave">Un voto es dudoso cuando viene de una cuenta creada para esta fecha, que votó a una sola persona y no hizo nada más en PulsoLook. Puede ser alguien real que llegó invitado.</p>}
    </div>
  );
}

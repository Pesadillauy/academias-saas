import Link from "@/componentes/ui/Enlace";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Clase } from "@/componentes/inicio/Clase";
import { Icono } from "@/componentes/ui/Icono";
import { elegirDesafio, faseDesafio, resumenFase } from "@/dominio/desafios";
import { FOTO_DESAFIO, ganadores, listarDesafios } from "@/lib/desafios";
import { misGustos } from "@/lib/gustos";

const SEMANA = 7 * 86400000;

/** El desafío en curso que más le interesa a esta persona y quién ganó el último. Sin desafíos no dibuja nada. */
export async function DesafioInicio({ db, uid }: { db: SupabaseClient; uid: string }) {
  const [todos, gustos] = await Promise.all([listarDesafios(db, 30), misGustos()]);
  const ahora = new Date().getTime();
  const conRubro = todos.map((d) => ({ ...d, slug: d.rubro?.slug ?? null }));
  const elegir = (lista: typeof conRubro) => elegirDesafio(lista.map((d) => ({ d, rubro: d.slug })), gustos)?.d;
  const actual = elegir(conRubro.filter((d) => ["abierto", "votacion"].includes(faseDesafio(d, ahora))));
  const recientes = conRubro.filter((d) => d.estado === "finalizado" && ahora - Date.parse(d.finalizado_en ?? d.termina_en) < SEMANA);
  const [{ data: mia }, premios] = await Promise.all([
    actual ? db.from("desafio_participaciones").select("trabajo").match({ desafio: actual.id, autor: uid }).maybeSingle() : Promise.resolve({ data: null }),
    ganadores(db, recientes.map((d) => d.id)),
  ]);
  const ultimo = elegir(recientes.filter((d) => premios.has(d.id)));
  const premio = ultimo && premios.get(ultimo.id);
  if (!actual && !premio) return null;
  return (
    <>
      {actual && <Clase href={`/desafios/${actual.id}`} foto={actual.rubro?.imagen_url || FOTO_DESAFIO} titulo={actual.titulo}
        detalle={mia ? `Estás participando. ${resumenFase(actual, ahora)}` : `Desafío de la semana. ${resumenFase(actual, ahora)}`} accion={!mia && faseDesafio(actual, ahora) === "abierto" ? "Participar" : "Votar"} />}
      {premio && <Link className="ganador-inicio" href={`/desafios/${ultimo.id}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {premio.foto && <img src={premio.foto} alt="" />}
        <span><small><Icono n="trofeo" t={15} />Ganó el desafío</small><strong>{premio.nombre}</strong>{ultimo.titulo}</span><Icono n="flecha" t={16} />
      </Link>}
    </>
  );
}

/** Desafíos que ganó una persona, para su perfil. */
export async function DesafiosGanados({ db, persona }: { db: SupabaseClient; persona: string }) {
  const { data } = await db.from("desafio_participaciones").select("trabajo,desafios!desafio_participaciones_desafio_fkey(id,titulo)").eq("autor", persona).eq("puesto", 1).gt("votos", 0)
    .order("creado", { ascending: false }).limit(5).returns<{ trabajo: string; desafios: { id: string; titulo: string } | null }[]>();
  if (!data?.length) return null;
  return <ul className="desafios-ganados" aria-label="Desafíos ganados">{data.map((g) => g.desafios && <li key={g.trabajo}><Link href={"/desafios/" + g.desafios.id}><Icono n="trofeo" t={16} />Ganó «{g.desafios.titulo}»</Link></li>)}</ul>;
}

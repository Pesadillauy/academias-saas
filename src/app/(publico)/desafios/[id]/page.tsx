import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { cache } from "react";
import { participarDesafio, retirarDelDesafio } from "@/acciones/desafios";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Galeria, type Presentado } from "@/componentes/desafios/Galeria";
import { Publicar } from "@/componentes/red/Publicar";
import { Icono } from "@/componentes/ui/Icono";
import { cuantos, dia, faseDesafio, resumenFase, ultimoDia, VOTOS_POR_PERSONA, type Desafio } from "@/dominio/desafios";
import { guiaReceta } from "@/dominio/receta";
import { listarRubros } from "@/lib/catalogo";
import { FOTO_DESAFIO } from "@/lib/desafios";
import { conBase } from "@/lib/rutas";
import { metadatosPublicos } from "@/lib/seo";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import "@/componentes/desafios/desafios.css";

const POR_PAGINA = 24;
const cargar = cache(async (id: string) => {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null;
  const db = await crearClienteServidor();
  const [{ data }, rubros] = await Promise.all([db.from("desafios").select("*").eq("id", id).maybeSingle<Desafio>(), listarRubros()]);
  return data && { ...data, rubro: rubros.find((r) => r.id === data.rubro_id) ?? null, rubros };
});

export async function generateMetadata({ params }: PageProps<"/desafios/[id]">): Promise<Metadata> {
  const d = await cargar((await params).id);
  return d ? metadatosPublicos({ titulo: `${d.titulo}, desafío de la semana`, descripcion: d.consigna, ruta: `/desafios/${d.id}`, imagen: d.rubro?.imagen_url || FOTO_DESAFIO }) : {};
}

export default async function PaginaDesafio({ params, searchParams }: PageProps<"/desafios/[id]">) {
  const [d, sp] = [await cargar((await params).id), await searchParams];
  if (!d) notFound();
  const db = await crearClienteServidor();
  const pagina = Math.max(1, Math.min(1000, parseInt(String(sp.p), 10) || 1));
  const [user, { data: numeros }] = await Promise.all([usuarioActual(), db.rpc("desafio_numeros", { p_desafio: d.id }).maybeSingle<{ trabajos: number; votantes: number }>()]);
  const ahora = new Date().getTime(), fase = faseDesafio(d, ahora), abierto = fase === "abierto";
  const ruta = `/desafios/${d.id}`;
  return (
    <div className="vista ancha desafios">
      <Link className="volver" href="/desafios">Todos los desafíos</Link>
      <header className="desafio-cabeza" style={{ backgroundImage: `linear-gradient(#0b0c0e33,#0b0c0ed9 55%,#0b0c0ef5),url(${JSON.stringify(conBase(d.rubro?.imagen_url || FOTO_DESAFIO))})` }}>
        <small>{d.rubro?.nombre ?? "Todos los rubros"}</small>
        <h1>{d.titulo}</h1>
        <p>{d.consigna}</p>
        <p><strong>{resumenFase(d, ahora)}</strong>{!!numeros?.trabajos && `. ${cuantos(numeros.trabajos, "trabajo presentado", "trabajos presentados")}${numeros.votantes ? ` y ${cuantos(numeros.votantes, "persona votó", "personas votaron")}` : ""}`}</p>
        {!user && (abierto || fase === "votacion") && <Link className="boton" href={`/ingresar?siguiente=${ruta}`}>{abierto ? "Ingresar para participar o votar" : "Ingresar para votar"}</Link>}
      </header>
      <Avisos sp={sp} />
      {user && <Adentro d={d} uid={user.id} fase={fase} pagina={pagina} publicar={typeof sp.publicar === "string" ? "trabajo" : undefined} />}
      <details className="desafio-reglas" open={fase === "proximo" || !user}>
        <summary>Cómo funciona</summary>
        <ul>
          <li>Se participa del {dia(d.empieza_en)} al {ultimoDia(d.cierra_envios_en)}, con un solo trabajo por persona{d.rubro && ` de ${d.rubro.nombre.toLowerCase()}`}.</li>
          <li>Se vota hasta el {ultimoDia(d.termina_en)} inclusive. Cada persona tiene {VOTOS_POR_PERSONA} votos para trabajos distintos y no puede votar el suyo.</li>
          <li>Para votar, la cuenta tiene que tener al menos un día.</li>
          <li>Los votos se muestran recién al final, y los trabajos salen en un orden distinto para cada persona.</li>
          <li>Gana el trabajo más votado. Si hay empate, gana el que se presentó primero.</li>
          <li>El premio es salir destacado en el inicio durante una semana y llevar el reconocimiento en el perfil.</li>
          <li>Los votos de cuentas creadas para hacer trampa se anulan.</li>
        </ul>
      </details>
    </div>
  );
}

type Fila = { id: string; autor: string; texto: string; perfiles: { nombre: string } | null };

async function Adentro({ d, uid, fase, pagina, publicar }: { d: NonNullable<Awaited<ReturnType<typeof cargar>>>; uid: string; fase: string; pagina: number; publicar?: string }) {
  const db = await crearClienteServidor();
  const enCurso = fase === "abierto" || fase === "votacion";
  const [{ data: orden, error }, { data: votos }, { data: mia }, { data: yo }] = await Promise.all([
    db.rpc("desafio_galeria", { p_desafio: d.id, p_desde: (pagina - 1) * POR_PAGINA, p_limite: POR_PAGINA + 1 }),
    db.from("desafio_votos").select("trabajo").match({ desafio: d.id, votante: uid }),
    db.from("desafio_participaciones").select("trabajo,descalificada").match({ desafio: d.id, autor: uid }).maybeSingle(),
    db.from("perfiles").select("nombre,avatar_url").eq("id", uid).maybeSingle(),
  ]);
  const puestos = ((orden ?? []) as { trabajo: string; votos: number | null; puesto: number | null }[]);
  const deEstaPagina = puestos.slice(0, POR_PAGINA);
  const { data: filas } = deEstaPagina.length
    ? await db.from("trabajos").select("id,autor,texto,perfiles!trabajos_autor_fkey(nombre)").in("id", deEstaPagina.map((p) => p.trabajo)).returns<Fila[]>() : { data: [] as Fila[] };
  const trabajos = deEstaPagina.flatMap((p) => { const t = filas?.find((x) => x.id === p.trabajo); return t ? [{ ...p, ...t }] : []; });
  const { data: fotos } = trabajos.length ? await db.storage.from("trabajos").createSignedUrls(trabajos.map((t) => `${t.autor}/${t.id}.webp`), 3600) : { data: [] };
  const votados = new Set((votos ?? []).map((v) => v.trabajo as string));
  const lista: Presentado[] = trabajos.map((t, i) => ({ trabajo: t.id, autor: t.autor, nombre: t.perfiles?.nombre || "Miembro", texto: t.texto, foto: fotos?.[i]?.signedUrl || null, votos: t.votos, puesto: fase === "finalizado" && t.votos && t.puesto && t.puesto <= 3 ? t.puesto : null, votado: votados.has(t.id) }));
  const ganador = fase === "finalizado" && pagina === 1 && lista[0]?.puesto === 1 && lista[0].votos ? lista[0] : null;
  const ruta = `/desafios/${d.id}`;
  return (
    <>
      {ganador && (
        <section className="ganador">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <Link href={"/trabajo/" + ganador.trabajo}>{ganador.foto && <img src={ganador.foto} alt={ganador.texto} />}</Link>
          <div><Icono n="trofeo" t={34} /><h2>Ganó <Link href={"/perfil/" + ganador.autor}>{ganador.nombre}</Link></h2><p>{cuantos(ganador.votos!, "voto", "votos")}</p><p>{ganador.texto}</p></div>
        </section>
      )}
      {fase === "abierto" && !mia && <Participar d={d} uid={uid} />}
      {/* Sigue montado después de participar: si no, el editor se cerraría antes de mostrar que salió bien. */}
      {fase === "abierto" && <Publicar nombre={yo?.nombre ?? ""} foto={yo?.avatar_url} rubros={(d.rubro ? [d.rubro] : d.rubros).map((r) => ({ slug: r.slug, nombre: r.nombre_corto || r.nombre, guia: guiaReceta(r.receta) }))} rubro={d.rubro?.slug} extras abrir={mia ? undefined : publicar} barra={false} desafio={d.id} />}
      {mia && enCurso && (
        <section className="mi-participacion">
          <p>{mia.descalificada ? "Tu trabajo quedó fuera de este desafío. Sigue publicado en tu perfil." : <>Tu trabajo está participando. <Link href={"/trabajo/" + mia.trabajo}>Verlo</Link></>}</p>
          {!mia.descalificada && <details><summary>Retirarlo</summary><form action={retirarDelDesafio}><input type="hidden" name="desafio" value={d.id} /><p>Se pierden los votos que ya tenga.</p><button className="boton-2">Sí, retirar mi trabajo</button></form></details>}
        </section>
      )}
      {fase !== "proximo" && fase !== "cancelado" && (
        <section>
          <h2>{fase === "finalizado" ? "Todos los trabajos" : "Trabajos presentados"}</h2>
          {error ? <p role="alert">No pudimos cargar los trabajos. Volvé a intentarlo en unos minutos.</p>
            : lista.length ? <Galeria key={pagina} lista={lista} yo={uid} votando={enCurso} usados={votados.size} />
              : <div className="feed-aviso"><h2>{pagina > 1 ? "No hay más trabajos" : "Todavía no hay trabajos"}</h2><p>{fase === "abierto" ? "Presentá el primero." : "Nadie llegó a presentar un trabajo."}</p></div>}
          <nav className="linea">
            {pagina > 1 && <Link href={`${ruta}?p=${pagina - 1}`}>Anteriores</Link>}
            {puestos.length > POR_PAGINA && <Link className="ml-auto" href={`${ruta}?p=${pagina + 1}`}>Ver más trabajos</Link>}
          </nav>
        </section>
      )}
    </>
  );
}

/** Presentar un trabajo que ya está publicado o subir uno nuevo. */
async function Participar({ d, uid }: { d: Desafio & { rubro: { nombre: string } | null }; uid: string }) {
  const db = await crearClienteServidor();
  let consulta = db.from("trabajos").select("id,texto").eq("autor", uid).order("creado", { ascending: false }).limit(30);
  if (d.rubro_id) consulta = consulta.eq("rubro_id", d.rubro_id);
  const [{ data: propios }, { data: usados }] = await Promise.all([consulta, db.from("desafio_participaciones").select("trabajo").eq("autor", uid)]);
  const libres = (propios ?? []).filter((t) => !usados?.some((u) => u.trabajo === t.id)).slice(0, 12);
  const { data: fotos } = libres.length ? await db.storage.from("trabajos").createSignedUrls(libres.map((t) => `${uid}/${t.id}.webp`), 3600) : { data: [] };
  return (
    <section className="participar">
      <h2>Participá</h2>
      <Link className="boton" href={`/desafios/${d.id}?publicar=trabajo`} scroll={false}><Icono n="mas" />Subir un trabajo nuevo</Link>
      {libres.length > 0 && (
        <form action={participarDesafio}>
          <input type="hidden" name="desafio" value={d.id} />
          <fieldset><legend>O elegí uno que ya publicaste{d.rubro && ` en ${d.rubro.nombre.toLowerCase()}`}</legend>
            <div>{libres.map((t, i) => (
              <label key={t.id}><input type="radio" name="trabajo" value={t.id} required />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {fotos?.[i]?.signedUrl ? <img src={fotos[i].signedUrl} alt={t.texto} loading="lazy" /> : <span>{t.texto}</span>}
              </label>
            ))}</div>
          </fieldset>
          <BotonEnvio textoCargando="Presentando…">Presentar este trabajo</BotonEnvio>
        </form>
      )}
    </section>
  );
}

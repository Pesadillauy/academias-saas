import Link from "@/componentes/ui/Enlace";
import type { ReactNode } from "react";
import { Icono } from "@/componentes/ui/Icono";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const POR_PAGINA = 30;

function Vacia({ titulo, texto, accion }: { titulo: string; texto: string; accion?: ReactNode }) {
  return <div className="feed-aviso"><h2>{titulo}</h2><p>{texto}</p>{accion}</div>;
}

/** Fotos de los trabajos en cuadrícula. Los fijados van primero. */
export async function CuadriculaTrabajos({ perfil, ruta, pagina, mio }: { perfil: string; ruta: string; pagina: number; mio: boolean }) {
  const db = await crearClienteServidor(), desde = (pagina - 1) * POR_PAGINA;
  const { data, error } = await db.from("trabajos").select("id,texto,fotos,fijado").eq("autor", perfil).order("fijado", { ascending: false, nullsFirst: false }).order("creado", { ascending: false }).range(desde, desde + POR_PAGINA);
  if (error) return <Vacia titulo="No pudimos cargar los trabajos" texto="Volvé a intentarlo en unos minutos." />;
  const lista = data.slice(0, POR_PAGINA);
  if (!lista.length) return <Vacia titulo="Todavía no hay trabajos" texto={mio ? "Subí la foto de tu último trabajo y contá qué técnica usaste." : "Cuando publique un trabajo lo vas a ver acá."} accion={mio && <Link className="primary-link" href="/?publicar=trabajo">Publicar un trabajo</Link>} />;
  const { data: fotos } = await db.storage.from("trabajos").createSignedUrls(lista.map((t) => `${perfil}/${t.id}.webp`), 3600);
  return (
    <>
      <ul className="perfil-grilla">
        {lista.map((t, i) => (
          <li key={t.id}>
            <Link href={"/trabajo/" + t.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {fotos?.[i]?.signedUrl ? <img src={fotos[i].signedUrl} alt={t.texto} loading="lazy" /> : <span>{t.texto}</span>}
              {(t.fijado || t.fotos > 1) && <i className="marcas">{t.fijado && <span title="Fijado"><Icono n="fijar" t={15} lleno /></span>}{t.fotos > 1 && <span title={t.fotos + " fotos"}><Icono n="varias" t={15} /></span>}</i>}
            </Link>
          </li>
        ))}
      </ul>
      <nav className="linea">
        {pagina > 1 && <Link href={`${ruta}?vista=trabajos&g=${pagina - 1}`}>Más recientes</Link>}
        {data.length > POR_PAGINA && <Link className="ml-auto" href={`${ruta}?vista=trabajos&g=${pagina + 1}`}>Más antiguos</Link>}
      </nav>
    </>
  );
}

/** Tomas (videos cortos). Quién ve cada una lo decide la base. */
export async function CuadriculaTomas({ perfil, mio }: { perfil: string; mio: boolean }) {
  const db = await crearClienteServidor();
  const { data } = await db.from("red_medios").select("id,titulo,archivo,estado").eq("autor", perfil).eq("tipo", "toma").order("creado", { ascending: false }).limit(POR_PAGINA);
  if (!data?.length) return <Vacia titulo="Todavía no hay tomas" texto={mio ? "Mostrá un corte, un diseño o una técnica en un video corto." : "Cuando publique un video corto lo vas a ver acá."} accion={mio && <Link className="primary-link" href="/historias">Crear una toma</Link>} />;
  const { data: urls } = await db.storage.from("red-medios").createSignedUrls(data.map((m) => m.archivo), 3600);
  return (
    <ul className="perfil-grilla" data-tomas>
      {data.map((m, i) => (
        <li key={m.id}>
          <Link href={`/historias?tipo=toma#medio-${m.id}`} aria-label={m.titulo}>
            {urls?.[i]?.signedUrl && <video src={urls[i].signedUrl + "#t=0.1"} preload="metadata" muted playsInline tabIndex={-1} />}
            <small>{m.estado === "visible" ? m.titulo : m.estado === "pendiente" ? "En revisión" : m.estado === "retirado" ? "Retirada" : "No aprobada"}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}

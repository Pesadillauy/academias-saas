import Link from "@/componentes/ui/Enlace";
import { Suspense } from "react";
import { FiltroRubros } from "@/componentes/comun/FiltroRubros";
import { Reintentar } from "@/componentes/comun/Reintentar";
import { Vista } from "@/componentes/comun/Vista";
import { Historias } from "@/componentes/red/Historias";
import { Recomendados } from "@/componentes/invitar/Recomendados";
import { Destacados } from "@/componentes/publicidad/Destacados";
import { Novedades } from "@/componentes/tienda/Novedades";
import { Avatar } from "@/componentes/ui/Avatar";
import { Icono } from "@/componentes/ui/Icono";
import { listarRubros } from "@/lib/catalogo";
import { sinBloqueados } from "@/lib/bloqueos";
import { misGustos } from "@/lib/gustos";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Explorar" };
const POR_PAGINA = 24;

/** Cuadrícula de trabajos y tomas para descubrir gente del oficio. */
export default async function Descubrir({ searchParams }: PageProps<"/descubrir">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const pagina = Math.max(1, Math.min(1000, parseInt(String(sp.p), 10) || 1));
  const db = await crearClienteServidor();
  const [rubros, user] = await Promise.all([listarRubros(), usuarioActual()]);
  const rubro = rubros.find((r) => r.slug === sp.rubro);
  const texto = q.replace(/[%_\\]/g, "\\$&");
  const patron = `"%${q.replace(/^@/, "").replace(/["\\%]/g, "").replace(/_/g, "\\\\_")}%"`;
  let consulta = db.from("trabajos").select("id,autor,texto,fotos,perfiles!trabajos_autor_fkey(nombre)");
  const paraVos = !rubro && !q && (await misGustos()).length
    ? (await db.rpc("trabajos_para_mi", { p_desde: (pagina - 1) * POR_PAGINA, p_limite: POR_PAGINA + 1 })).data as { id: string }[] | null : null;
  consulta = paraVos ? consulta.in("id", paraVos.map((t) => t.id)) : consulta.order("creado", { ascending: false }).range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  if (rubro) consulta = consulta.eq("rubro_id", rubro.id);
  if (q) consulta = consulta.ilike("texto", `%${texto}%`);
  const [{ data: filas, error }, { data: halladas }] = await Promise.all([
    consulta,
    q ? db.from("perfiles").select("id,nombre,usuario,avatar_url,oficio").or(`nombre.ilike.${patron},usuario.ilike.${patron}`).limit(12) : Promise.resolve({ data: null }),
  ]);
  const personas = await sinBloqueados(db, halladas ?? []);
  const data = paraVos ? paraVos.flatMap((p) => filas?.find((t) => t.id === p.id) ?? []) : filas;
  const lista = (data ?? []).slice(0, POR_PAGINA) as unknown as { id: string; autor: string; texto: string; fotos: number; perfiles: { nombre: string } | null }[];
  const { data: fotos } = lista.length ? await db.storage.from("trabajos").createSignedUrls(lista.map((t) => `${t.autor}/${t.id}.webp`), 3600) : { data: [] };
  const enlace = (r: string, p = 1) => "/descubrir?" + new URLSearchParams({ ...(q && { q }), ...(r && { rubro: r }), ...(p > 1 && { p: String(p) }) });
  return (
    <div className="vista ancha descubrir">
      <h1 className="sr-only">Explorar</h1>
      {rubro && <Vista rubro={rubro.slug} cuenta />}
      <form action="" role="search"><input type="search" name="q" defaultValue={q} placeholder="Buscar técnicas o personas" aria-label="Buscar técnicas o personas" />{rubro && <input type="hidden" name="rubro" value={rubro.slug} />}</form>
      <FiltroRubros rubros={rubros} actual={rubro?.slug} enlace={(r) => enlace(r)} />
      {!!personas?.length && <nav className="personas" aria-label="Personas">{personas.map((p) => <Link key={p.id} href={"/perfil/" + p.id}><Avatar nombre={p.nombre} foto={p.avatar_url} t={42} /><span><strong>{p.nombre || "Miembro"}</strong><small>{p.oficio || (p.usuario && "@" + p.usuario)}</small></span></Link>)}</nav>}
      {!q && !rubro && pagina === 1 && user && <Historias uid={user.id} modo="tomas" />}
      {!q && pagina === 1 && <Suspense fallback={null}><Destacados rubro={rubro?.slug} /></Suspense>}
      {!q && pagina === 1 && <Suspense fallback={null}><Novedades rubro={rubro?.slug} /></Suspense>}
      {!q && !rubro && pagina === 1 && <Suspense fallback={null}><Recomendados /></Suspense>}
      {error ? <div className="feed-aviso" role="alert"><h2>No pudimos cargar los trabajos</h2><p>Puede ser tu conexión o algo pasajero de nuestro lado.</p><Reintentar /></div>
        : lista.length ? (
          <div className="cuadricula">
            {lista.map((t, i) => (
              <Link key={t.id} href={"/trabajo/" + t.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {fotos?.[i]?.signedUrl && <img src={fotos[i].signedUrl} alt={t.texto.slice(0, 120)} loading={i > 8 ? "lazy" : undefined} />}
                {t.fotos > 1 && <i className="marcas"><Icono n="varias" t={15} /></i>}
                <span>{t.perfiles?.nombre || "Miembro"}</span>
              </Link>
            ))}
          </div>
        ) : !personas?.length && <div className="feed-aviso"><h2>{q ? `Nada con "${q}"` : rubro ? "Todavía no hay trabajos de " + rubro.nombre.toLowerCase() : "Todavía no hay trabajos"}</h2><p>{q ? "Probá con otra palabra o mirá todos los rubros." : "Publicá el primero y abrí el camino."}</p><Link className="primary-link" scroll={false} href={q ? "/descubrir" : "/?publicar=trabajo"}>{q ? "Ver todo" : "Publicar un trabajo"}</Link></div>}
      {(pagina > 1 || (data?.length ?? 0) > POR_PAGINA) && <nav className="flex justify-between py-6 text-primario">{pagina > 1 && <Link href={enlace(rubro?.slug ?? "", pagina - 1)}>Anteriores</Link>}{(data?.length ?? 0) > POR_PAGINA && <Link className="ml-auto" href={enlace(rubro?.slug ?? "", pagina + 1)}>Ver más</Link>}</nav>}
    </div>
  );
}

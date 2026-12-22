import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { FiltroRubros } from "@/componentes/comun/FiltroRubros";
import { Reintentar } from "@/componentes/comun/Reintentar";
import { Vista } from "@/componentes/comun/Vista";
import { Historias } from "@/componentes/red/Historias";
import { Publicar } from "@/componentes/red/Publicar";
import { ListaTrabajos } from "@/componentes/trabajo/ListaTrabajos";
import { Icono } from "@/componentes/ui/Icono";
import { listarRubros } from "@/lib/catalogo";
import { guiaReceta } from "@/dominio/receta";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import { recetaParaRepetir } from "@/servicios/recetas";
import { paginaMuro, type FiltroMuro } from "@/servicios/muro";

export async function Muro({sp,compacto=false,perfil,guardados=false,trabajo}:{perfil?:string;/** Solo esta publicación. */trabajo?:string;guardados?:boolean;sp:Record<string,string|string[]|undefined>;compacto?:boolean}) {
  const pagina = Math.max(1, Math.min(10000, parseInt(String(sp.p), 10) || 1));
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/comunidad");
  const tag = typeof sp.tag === "string" && /^[\p{L}\d]{1,60}$/u.test(sp.tag) ? sp.tag : "";
  const siguiendo = sp.siguiendo === "1" && !perfil;
  const rubros = await listarRubros();
  const rubro = rubros.find((r) => r.slug === sp.rubro);
  const filtro: FiltroMuro = { ...(tag && { tag }), ...(rubro && { rubro: rubro.slug }), ...(siguiendo && { siguiendo }), ...(guardados && { guardados }), ...(perfil && { perfil }), ...(trabajo && { trabajo }) };
  const [muro, { data: yo }, repetir] = await Promise.all([
    paginaMuro(db, user.id, filtro, pagina),
    db.from("perfiles").select("nombre,avatar_url").eq("id", user.id).maybeSingle(),
    recetaParaRepetir(db, sp.receta),
  ]);
  const { trabajos: lista, error } = muro;
  const publicar = typeof sp.publicar === "string" ? sp.publicar : undefined;
  const solo = !!perfil || !!trabajo;
  const base = compacto ? "/?" : "/comunidad?";
  // Mirar un rubro o abrir un trabajo enseña qué le interesa.
  const mirado = rubro?.slug ?? (trabajo && lista[0]?.autor !== user.id ? lista[0]?.rubro?.slug : undefined);
  return (
    <div className={solo || compacto ? "muro" : "vista muro"}>
      {mirado && <Vista rubro={mirado} cuenta />}
      {!compacto && !solo && <h1>Comunidad</h1>}
      {!solo && <Historias uid={user.id} modo="circulos" nombre={yo?.nombre} foto={yo?.avatar_url} publicar={base + "publicar=historia"} />}
      {!solo && !error && <Publicar nombre={yo?.nombre ?? ""} foto={yo?.avatar_url} rubros={rubros.map((r) => ({ slug: r.slug, nombre: r.nombre_corto || r.nombre, guia: guiaReceta(r.receta) }))} rubro={rubro?.slug} extras abrir={publicar} repetir={repetir} />}
      {!solo && (
        <div className="muro-filtros">
          <nav className="pestanas" aria-label="Qué trabajos ver">
            <Link href={base} aria-current={!siguiendo ? "page" : undefined}>Para vos</Link>
            <Link href={base + "siguiendo=1"} aria-current={siguiendo ? "page" : undefined}>Siguiendo</Link>
            <Link href={"/perfil/" + user.id + "?vista=guardados"}>Guardados</Link>
            <Link href="/recetario">Recetario</Link>
          </nav>
          <FiltroRubros rubros={rubros} actual={rubro?.slug} enlace={(r) => base + (siguiendo ? "siguiendo=1&" : "") + (tag ? "tag=" + encodeURIComponent(tag) + "&" : "") + (r ? "rubro=" + r : "")} />
          {tag && <Link className="muro-tag" href="/comunidad">#{tag}<Icono n="cerrar" t={14} /></Link>}
        </div>
      )}
      {error && <div className="feed-aviso" role="alert"><h2>No pudimos cargar la comunidad</h2><p>Puede ser tu conexión o algo pasajero de nuestro lado.</p><Reintentar/></div>}
      {!error && !lista.length && (
        <div className="feed-aviso">
          <h2>{trabajo?"Ese trabajo ya no está":pagina>1?"Llegaste al final":guardados?"Todavía no guardaste trabajos":siguiendo?"Todavía no hay trabajos de las personas que seguís":rubro?"Todavía no hay trabajos de "+rubro.nombre.toLowerCase():"Todavía no hay trabajos"}</h2>
          <p>{trabajo?"Lo borraron o no tenés acceso.":pagina>1?"No hay más trabajos para mostrar.":guardados?"Tocá Guardar en un trabajo de la comunidad para encontrarlo acá.":perfil?"Cuando publique un trabajo lo vas a ver acá.":"Publicá el primero: contá qué técnica usaste y pedí consejos."}</p>
          {pagina>1||guardados||siguiendo
            ? <Link className="primary-link" href={compacto?"/":"/comunidad"}>Ver toda la comunidad</Link>
            : !solo && <Link className="primary-link" href={base+(rubro?"rubro="+rubro.slug+"&":"")+"publicar=trabajo"} scroll={false}>Publicar el primero</Link>}
        </div>
      )}
      {lista.length > 0 && <ListaTrabajos key={JSON.stringify([filtro, pagina, lista[0].id])} inicio={muro} filtro={filtro} pagina={pagina} yo={{ id: user.id, nombre: yo?.nombre ?? "", foto: yo?.avatar_url ?? null }} abiertos={!!trabajo} />}
    </div>
  );
}

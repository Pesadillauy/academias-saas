import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { FiltroRubros } from "@/componentes/comun/FiltroRubros";
import { Reintentar } from "@/componentes/comun/Reintentar";
import { ListaTrabajos } from "@/componentes/trabajo/ListaTrabajos";
import { listarRubros } from "@/lib/catalogo";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import { paginaMuro, type FiltroMuro } from "@/servicios/muro";

export const metadata = { title: "Recetario" };

const VISTAS = {
  todas: { nombre: "Descubrir", titulo: "Todavía no hay recetas", texto: "Sé la primera persona en compartir cómo hizo un look: productos, medidas y tiempo.", href: "/comunidad?publicar=trabajo", accion: "Publicar un trabajo" },
  guardadas: { nombre: "Guardadas", titulo: "Todavía no guardaste recetas", texto: "Cuando un look te guste, tocá Guardar receta y lo vas a tener acá para repetirlo.", href: "/recetario", accion: "Descubrir recetas" },
  mias: { nombre: "Mías", titulo: "Todavía no compartiste recetas", texto: "Al publicar un trabajo, abrí Receta. En los que ya publicaste, tocá los tres puntos y elegí Sumar receta.", href: "/comunidad?publicar=trabajo", accion: "Publicar un trabajo" },
};

/** Los trabajos que tienen receta: los de la comunidad, los guardados y los propios. */
export default async function Recetario({ searchParams }: PageProps<"/recetario">) {
  const sp = await searchParams;
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/recetario");
  const vista = sp.vista === "guardadas" || sp.vista === "mias" ? sp.vista : "todas";
  const rubros = await listarRubros();
  const rubro = rubros.find((r) => r.slug === sp.rubro);
  const filtro: FiltroMuro = { recetas: true, ...(rubro && { rubro: rubro.slug }), ...(vista === "guardadas" && { guardados: true }), ...(vista === "mias" && { perfil: user.id }) };
  const [muro, { data: yo }] = await Promise.all([
    paginaMuro(db, user.id, filtro, 1),
    db.from("perfiles").select("nombre,avatar_url").eq("id", user.id).maybeSingle(),
  ]);
  const enlace = (v: string, r?: string) => "/recetario?" + new URLSearchParams({ ...(v !== "todas" && { vista: v }), ...(r && { rubro: r }) });
  const vacia = VISTAS[vista];
  return (
    <div className="vista muro">
      <h1>Recetario</h1>
      <p className="ayuda">Con qué se hizo cada look, con qué medidas y en cuánto tiempo.</p>
      <div className="muro-filtros">
        <nav className="pestanas" aria-label="Qué recetas ver">{Object.entries(VISTAS).map(([k, v]) => <Link key={k} href={enlace(k, rubro?.slug)} aria-current={k === vista ? "page" : undefined}>{v.nombre}</Link>)}</nav>
        <FiltroRubros rubros={rubros} actual={rubro?.slug} enlace={(r) => enlace(vista, r)} />
      </div>
      {muro.error ? <div className="feed-aviso" role="alert"><h2>No pudimos cargar las recetas</h2><p>Puede ser tu conexión o algo pasajero de nuestro lado.</p><Reintentar /></div>
        : muro.trabajos.length ? <ListaTrabajos key={JSON.stringify([filtro, muro.trabajos[0].id])} inicio={muro} filtro={filtro} pagina={1} yo={{ id: user.id, nombre: yo?.nombre ?? "", foto: yo?.avatar_url ?? null }} />
          : <div className="feed-aviso"><h2>{rubro ? `${vacia.titulo} de ${rubro.nombre.toLowerCase()}` : vacia.titulo}</h2><p>{vacia.texto}</p><Link className="primary-link" href={vacia.href}>{vacia.accion}</Link></div>}
    </div>
  );
}

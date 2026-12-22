import Link from "@/componentes/ui/Enlace";
import { FiltroRubros } from "@/componentes/comun/FiltroRubros";
import { TarjetaOportunidad } from "@/componentes/oportunidades/Tarjeta";
import { esTipo, porCercania, TIPOS } from "@/dominio/oportunidades";
import { listarRubros } from "@/lib/catalogo";
import { buscarOportunidades, miZona } from "@/lib/oportunidades";
import { metadatosPublicos } from "@/lib/seo";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = metadatosPublicos({ titulo: "Modelos y trabajo", descripcion: "Sumate como modelo para prácticas de corte, color, uñas y estética, o encontrá empleo y alquiler de sillón en tu zona.", ruta: "/oportunidades" });
const POR_PAGINA = 24;

export default async function Oportunidades({ searchParams }: PageProps<"/oportunidades">) {
  const sp = await searchParams;
  const uno = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 70) : "");
  const tipo = esTipo(sp.tipo) ? sp.tipo : undefined, rubro = uno("rubro"), donde = uno("donde");
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  const [rubros, lista, zona] = await Promise.all([listarRubros(), buscarOportunidades(db, { tipo, rubro, donde }), miZona(db, user)]);
  const ruta = (cambio: Record<string, string>) => {
    const q = new URLSearchParams(Object.entries({ tipo: tipo ?? "", rubro, donde, ...cambio }).filter(([, v]) => v));
    return "/oportunidades" + (q.size ? "?" + q : "");
  };
  const ordenadas = porCercania(lista ?? [], zona), cuantas = Math.max(1, Math.min(9, parseInt(uno("pagina"), 10) || 1)) * POR_PAGINA;
  return (
    <section className="vista ancha oportunidades">
      <h1>Modelos y trabajo</h1>
      <p>Prestate como modelo para una práctica, o encontrá empleo y alquiler de sillón cerca tuyo.</p>
      <div className="acciones">
        <Link className="primary-link" href={"/oportunidades/nueva" + (tipo ? "?tipo=" + tipo : "")}>Publicar</Link>
        {user && <Link href="/oportunidades/mias">Mis publicaciones y postulaciones</Link>}
      </div>
      <nav className="pestanas" aria-label="Qué buscás">
        <Link href={ruta({ tipo: "" })} aria-current={!tipo ? "page" : undefined}>Todo</Link>
        {Object.entries(TIPOS).map(([k, t]) => <Link key={k} href={ruta({ tipo: k })} aria-current={tipo === k ? "page" : undefined}>{t.plural}</Link>)}
      </nav>
      <FiltroRubros rubros={rubros} actual={rubro} enlace={(r) => ruta({ rubro: r })} />
      <form className="op-buscar" action={undefined}>
        {tipo && <input type="hidden" name="tipo" value={tipo} />}{rubro && <input type="hidden" name="rubro" value={rubro} />}
        <input type="search" name="donde" defaultValue={donde} placeholder="Ciudad o barrio" aria-label="Ciudad o barrio" maxLength={70} />
        <button className="boton-2">Buscar</button>
      </form>
      {lista === null ? <p role="alert">No pudimos cargar las publicaciones. Volvé a intentarlo en unos minutos.</p>
        : !ordenadas.length ? <div className="feed-aviso mt-5"><h2>{tipo || rubro || donde ? "No hay publicaciones con esos filtros" : "Todavía no hay publicaciones"}</h2><p>Publicá la tuya y le va a aparecer primero a la gente de tu ciudad.</p>{(tipo || rubro || donde) && <Link className="boton-2" href="/oportunidades">Ver todo</Link>}</div>
          : <div className="op-lista">{ordenadas.slice(0, cuantas).map((o) => <TarjetaOportunidad key={o.id} o={o} />)}</div>}
      {ordenadas.length > cuantas && <div className="acciones"><Link className="boton-2" scroll={false} href={ruta({ pagina: String(cuantas / POR_PAGINA + 1) })}>Ver más</Link></div>}
    </section>
  );
}

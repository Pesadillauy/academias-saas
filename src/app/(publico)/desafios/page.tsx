import Link from "@/componentes/ui/Enlace";
import { Icono } from "@/componentes/ui/Icono";
import { cuantos, faseDesafio, resumenFase } from "@/dominio/desafios";
import { FOTO_DESAFIO, ganadores, listarDesafios } from "@/lib/desafios";
import { conBase } from "@/lib/rutas";
import { metadatosPublicos } from "@/lib/seo";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import "@/componentes/desafios/desafios.css";

export const metadata = metadatosPublicos({ titulo: "Desafío de la semana", descripcion: "Subí tu trabajo, votá los que más te gusten y ganá un lugar destacado en PulsoLook. Hay desafíos de barbería, uñas, maquillaje, color y más.", ruta: "/desafios" });

export default async function Desafios() {
  const db = await crearClienteServidor();
  const todos = await listarDesafios(db);
  const ahora = new Date().getTime();
  const en = (...fases: string[]) => todos.filter((d) => fases.includes(faseDesafio(d, ahora)));
  const abiertos = en("abierto", "votacion", "recuento").reverse(), proximos = en("proximo").reverse(), terminados = en("finalizado");
  const premios = await ganadores(db, terminados.map((d) => d.id));
  return (
    <div className="vista ancha desafios">
      <h1>Desafío de la semana</h1>
      <p>Presentá tu trabajo, votá los que más te gusten y ganá un lugar destacado en PulsoLook.</p>
      {!abiertos.length && <div className="feed-aviso"><h2>No hay un desafío abierto</h2><p>{proximos.length ? "Mirá abajo cuándo empieza el próximo." : "Estamos preparando el próximo."}</p></div>}
      <div className="desafios-abiertos">
        {abiertos.map((d) => (
          <Link key={d.id} href={`/desafios/${d.id}`} style={{ backgroundImage: `linear-gradient(transparent 20%,#0b0c0ef0 85%),url(${JSON.stringify(conBase(d.rubro?.imagen_url || FOTO_DESAFIO))})` }}>
            <small>{d.rubro?.nombre ?? "Todos los rubros"}</small><strong>{d.titulo}</strong><span>{resumenFase(d, ahora)}</span>
          </Link>
        ))}
      </div>
      {proximos.length > 0 && <section><h2>Los que vienen</h2><ul className="desafios-lista">{proximos.map((d) => <li key={d.id}><Link href={`/desafios/${d.id}`}><span><strong>{d.titulo}</strong><small>{d.rubro?.nombre ?? "Todos los rubros"}. {resumenFase(d, ahora)}</small></span><Icono n="flecha" t={16} /></Link></li>)}</ul></section>}
      {terminados.length > 0 && <section><h2>Los que ya terminaron</h2><ul className="desafios-lista">{terminados.map((d) => {
        const g = premios.get(d.id);
        return (
          <li key={d.id}><Link href={`/desafios/${d.id}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {g?.foto && <img src={g.foto} alt="" loading="lazy" />}
            <span><strong>{d.titulo}</strong><small>{g ? `Ganó ${g.nombre} con ${cuantos(g.votos, "voto", "votos")}` : resumenFase(d, ahora)}</small></span><Icono n="flecha" t={16} />
          </Link></li>
        );
      })}</ul></section>}
    </div>
  );
}

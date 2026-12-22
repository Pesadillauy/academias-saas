import Link from "@/componentes/ui/Enlace";
import { BotonImprimir } from "@/componentes/armador/BotonImprimir";
import { DibujoToma } from "@/componentes/armador/DibujoToma";
import { CUIDADOS, consejosDe, DE_PRESENCIAL_A_ONLINE, LO_QUE_ESPERAMOS, PARA_GRABAR, SI_NO_QUERES_GRABAR, TOMAS } from "@/contenido/ensenar";
import { listarRubros } from "@/lib/catalogo";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { metadatosPublicos } from "@/lib/seo";
import "../guias/guias.css";
import "./guia-docente.css";

export const metadata = metadatosPublicos({
  titulo: "Guía para docentes: cómo armar tu curso", ruta: "/guia-docente",
  descripcion: "Qué esperamos de un curso en PulsoLook, cómo pasar tu clase presencial a videos y cómo grabarla con el celular.",
});

const Puntos = ({ de, orden }: { de: { titulo: string; texto: string }[]; orden?: boolean }) => {
  const Lista = orden ? "ol" : "ul";
  return <Lista className="puntos">{de.map((p) => <li key={p.titulo}><strong>{p.titulo}</strong>{p.texto}</li>)}</Lista>;
};

export default async function GuiaDocente() {
  const rubros = await listarRubros();
  return (
    <article className="guia guia-docente">
      <p className="solo-papel">PulsoLook · Guía para docentes · {urlSitio("/guia-docente", env.NEXT_PUBLIC_SITIO_URL).replace(/^https?:\/\//, "")}</p>
      <h1>Tu clase, ahora también en video</h1>
      <p className="bajada">Si sabés enseñar en persona, ya tenés lo más difícil. Acá está qué esperamos de un curso y cómo grabarlo con el celular que tenés.</p>
      <div className="arranque no-imprimir"><Link className="boton" href="/panel/cursos/armar">Armar mi curso</Link><BotonImprimir /></div>
      <nav className="indice no-imprimir" aria-label="En esta guía">
        <a href="#esperamos">Qué esperamos</a><a href="#pasar">De presencial a video</a><a href="#grabar">Cómo grabar</a><a href="#decir">Qué decir</a><a href="#rubro">Según tu rubro</a><a href="#cuidados">Cuidados</a>
      </nav>

      <section id="esperamos"><h2>Qué esperamos de un curso</h2><p>Esto es lo que miramos antes de publicarlo.</p><Puntos de={LO_QUE_ESPERAMOS} /></section>
      <section id="pasar"><h2>Cómo pasar tu clase presencial a videos</h2><Puntos de={DE_PRESENCIAL_A_ONLINE} orden /></section>
      <section id="grabar">
        <h2>Cómo grabar con el celular</h2>
        <Puntos de={PARA_GRABAR} />
      </section>
      <section id="tomas">
        <h2>Las cuatro tomas que vas a usar</h2>
        <p>En celeste, dónde va el celular.</p>
        <div className="tomas">{TOMAS.map((t) => <div key={t.plano}><DibujoToma plano={t.plano} /><strong>{t.titulo}</strong><p>{t.texto}</p></div>)}</div>
      </section>
      <section id="decir">
        <h2>Qué decir en cada paso</h2>
        <p>Tres frases alcanzan: qué hacés, por qué y cómo se nota que quedó bien. Por ejemplo:</p>
        <blockquote>“Abro la palanca y subo dos dedos. Lo hago así para que la máquina deje un poquito más de largo y no se marque la línea. Está bien cuando paso la mano y no siento un escalón.”</blockquote>
        <p>Hablá como en el salón. No hace falta actuar ni memorizar: el armador te deja el guion escrito, toma por toma, para leerlo en grande mientras grabás.</p>
      </section>
      <section id="rubro">
        <h2>Qué mostrar según tu rubro</h2>
        <div className="preguntas">{rubros.map((r) => <details key={r.slug}><summary>{r.nombre}</summary><ul>{consejosDe(r.slug).map((c) => <li key={c}>{c}</li>)}</ul></details>)}</div>
      </section>
      <section id="sin-grabar"><h2>¿No querés grabar?</h2><Puntos de={SI_NO_QUERES_GRABAR} /></section>
      <section id="cuidados"><h2>Cuidados antes de publicar</h2><ul>{CUIDADOS.map((c) => <li key={c}>{c}</li>)}</ul></section>
      <aside className="seguir no-imprimir">
        <h2>Contanos tu clase y te damos el material</h2>
        <p>Escribís los pasos como se los dirías a un alumno. Te devolvemos el texto de cada clase, el guion para grabar, las preguntas de repaso y las láminas con tus colores.</p>
        <div><Link className="boton" href="/panel/cursos/armar">Armar mi curso</Link><Link className="boton-2" href="/planes">Ver planes</Link></div>
      </aside>
    </article>
  );
}

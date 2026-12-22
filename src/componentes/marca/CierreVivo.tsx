import Link from "next/link";
import { BARRA, LETRAS } from "./trazos";

/** Cierre de una clase en vivo: el anillo de señal se apaga y aparecen las salidas. */
export function CierreVivo({ titulo, curso }: { titulo: string; curso: string }) {
  return (
    <section className="pl-cierre">
      <div className="estado"><span className="fuera" role="status">Vivo finalizado</span><span className="aire" aria-hidden="true"><b />EN VIVO</span></div>
      <div className="anillo" aria-hidden="true">
        <svg viewBox="0 0 196 196">
          <circle cx="98" cy="98" r="96" stroke="#242933" />
          <circle className="onda" cx="98" cy="98" r="96" />
          <circle className="senal" cx="98" cy="98" r="96" pathLength="100" />
        </svg>
        <svg className="marca" viewBox="0 20 74 128"><path d={BARRA} transform="translate(-84.7 22) scale(.25 .5)" /><path d={LETRAS[0]} /></svg>
      </div>
      <h1>El vivo terminó</h1>
      <p>{titulo}</p>
      <nav><Link className="pri" href={"/aula/" + curso}>Volver al curso</Link><Link className="sec" href="/">Volver al inicio</Link></nav>
    </section>
  );
}

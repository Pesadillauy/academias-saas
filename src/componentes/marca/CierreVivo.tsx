import type { FaseVivo } from "@/dominio/vivo/fase";
import { SalidasVivo } from "@/componentes/vivo/SalidasVivo";
import { BARRA, LETRAS } from "./trazos";

/** Pantalla de vivo terminado: el anillo de señal se apaga y aparecen el estado del replay y las salidas. */
export function CierreVivo({ titulo, curso, sesion, fase }: { titulo: string; curso: string; sesion: string; fase?: FaseVivo }) {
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
      <SalidasVivo sesion={sesion} curso={curso} fase={fase} />
    </section>
  );
}

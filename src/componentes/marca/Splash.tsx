import { BARRA, LETRAS } from "./trazos";

// Una vez por pestaña. Corre antes de pintar para que no parpadee en las recargas.
const UNA_VEZ = `try{if(sessionStorage.getItem("pl:splash"))document.documentElement.dataset.splash="visto";else sessionStorage.setItem("pl:splash","1")}catch{}`;

/** Splash de apertura (1,8 s + salida). Es solo CSS: sin JavaScript también se retira. */
export function Splash() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: UNA_VEZ }} />
      <div className="pl-splash" aria-hidden="true">
        <svg viewBox="0 0 643.22 148.11">
          <defs>
            <clipPath id="pl-corte-barra"><rect y="-1" width="643.22" height="29" /></clipPath>
            <clipPath id="pl-corte-letras"><rect x="-1" y="41" width="645.22" height="107.11" /></clipPath>
          </defs>
          <g clipPath="url(#pl-corte-barra)"><path className="barra" fill="#D4AF37" d={BARRA} /></g>
          <g clipPath="url(#pl-corte-letras)">
            {LETRAS.map((d, i) => <path key={i} className="letra" style={{ animationDelay: `${0.24 + i * 0.045}s` }} fill={i < 5 ? "#D4AF37" : "#F4F5F7"} d={d} />)}
          </g>
        </svg>
        <p>El ritmo detrás de cada look.</p>
      </div>
    </>
  );
}

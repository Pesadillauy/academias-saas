import { BARRA, LETRAS } from "./trazos";

/** Wordmark PulsoLook. Por defecto "Pulso" en oro y "Look" en blanco lino; con `dorado`, todo en oro. */
export function Logo({ dorado = false, className }: { dorado?: boolean; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 643.22 148.11" role="img" aria-label="PulsoLook">
      <path fill="#D4AF37" d={BARRA} />
      {LETRAS.map((d, i) => <path key={i} fill={i < 5 || dorado ? "#D4AF37" : "#F4F5F7"} d={d} />)}
    </svg>
  );
}

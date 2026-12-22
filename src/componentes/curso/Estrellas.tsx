const TRAZO = "M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z";

export function Estrella({ llena = true, t = 16 }: { llena?: boolean; t?: number }) {
  return <svg viewBox="0 0 24 24" width={t} height={t} aria-hidden fill={llena ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d={TRAZO} /></svg>;
}

/** Puntaje de una opinión, en cinco estrellas. */
export function Estrellas({ valor, t }: { valor: number; t?: number }) {
  return (
    <span role="img" aria-label={`${valor} de 5 estrellas`} className="inline-flex gap-0.5 text-oro">
      {[1, 2, 3, 4, 5].map((n) => <Estrella key={n} llena={n <= Math.round(valor)} t={t} />)}
    </span>
  );
}

export interface Valoracion { promedio: number; cantidad: number }

/** Promedio en una línea: "★ 4,8 (12 opiniones)". */
export function Promedio({ v, corto = false }: { v: Valoracion; corto?: boolean }) {
  const promedio = v.promedio.toLocaleString("es-UY", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <span className="inline-flex items-center gap-1">
      <span className="text-oro"><Estrella t={15} /></span>
      <span className="font-semibold">{promedio}</span>
      <span className="opacity-80">({v.cantidad}{corto ? "" : v.cantidad === 1 ? " opinión" : " opiniones"})</span>
    </span>
  );
}

import type { ReactNode } from "react";

/** Lima #C8F135 solo para badges puntuales (EN VIVO, NUEVO), siempre con texto tinta. */
export function InsigniaLima({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-lima px-2 py-0.5 text-[11px] font-bold tracking-wide text-tinta">{children}</span>;
}

export function PuntoVivo() {
  return (
    <span className="relative flex h-1.5 w-1.5">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-tinta/60" />
      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-tinta" />
    </span>
  );
}


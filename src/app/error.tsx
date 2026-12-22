"use client";
import Link from "@/componentes/ui/Enlace";

export default function ErrorPagina({ reset }: { error: Error; reset: () => void }) {
  return <div className="vista"><div className="feed-aviso" role="alert"><h2>Algo no salió bien</h2><p>No pudimos mostrar esta página. Probá de nuevo; si sigue igual, volvé en unos minutos.</p><div className="flex flex-wrap items-center justify-center gap-5"><button type="button" className="primary-link" onClick={reset}>Reintentar</button><Link href="/">Ir al inicio</Link></div></div></div>;
}

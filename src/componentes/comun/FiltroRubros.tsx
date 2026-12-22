import Link from "@/componentes/ui/Enlace";
import type { Rubro } from "@/lib/tipos";

/** Filtro horizontal del feed. Los rubros salen de la base. */
export function FiltroRubros({ rubros, actual, enlace }: { rubros: Pick<Rubro, "slug" | "nombre" | "nombre_corto">[]; actual?: string; enlace: (rubro: string) => string }) {
  return (
    <nav className="filtro-rubros" aria-label="Filtrar por rubro">
      {[{ slug: "", nombre: "Todo", nombre_corto: null }, ...rubros].map((r) => (
        <Link key={r.slug} href={enlace(r.slug)} scroll={false} aria-current={(actual ?? "") === r.slug ? "true" : undefined}>{r.nombre_corto || r.nombre}</Link>
      ))}
    </nav>
  );
}

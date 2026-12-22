import Link from "@/componentes/ui/Enlace";
import { minutosLectura, type Guia } from "@/contenido/guias";
import { conBase } from "@/lib/rutas";

export function TarjetasGuia({ guias }: { guias: Guia[] }) {
  return (
    <div className="grilla-guias">
      {guias.map((g) => (
        <Link key={g.slug} href={`/guias/${g.slug}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={conBase(g.imagen)} alt="" loading="lazy" />
          <span><strong>{g.titulo}</strong><small>{minutosLectura(g)} min de lectura</small></span>
        </Link>
      ))}
    </div>
  );
}

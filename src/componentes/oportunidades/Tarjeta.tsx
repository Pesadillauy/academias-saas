import Link from "@/componentes/ui/Enlace";
import { condiciones, cuandoEs, dondeEs, TIPOS } from "@/dominio/oportunidades";
import type { OportunidadPublicada } from "@/lib/oportunidades";
import { conBase } from "@/lib/rutas";
import "./oportunidades.css";

export function TarjetaOportunidad({ o, estado }: { o: OportunidadPublicada; estado?: string }) {
  const cuando = cuandoEs(o);
  return (
    <Link className="op-tarjeta" href={"/oportunidades/" + o.id}>
      <span className="op-foto" style={o.rubros?.imagen_url ? { backgroundImage: `url(${JSON.stringify(conBase(o.rubros.imagen_url))})` } : undefined} aria-hidden />
      <div>
        <span className="op-tipo">{TIPOS[o.tipo].nombre} · {o.rubros?.nombre_corto || o.rubros?.nombre}</span>
        <h2>{o.titulo}</h2>
        <p>{[o.negocio, dondeEs(o)].filter(Boolean).join(" · ")}</p>
        {cuando && <p>{cuando}</p>}
        {estado && <p className="op-estado">{estado}</p>}
        <p className="op-precio">{condiciones(o)}</p>
      </div>
    </Link>
  );
}

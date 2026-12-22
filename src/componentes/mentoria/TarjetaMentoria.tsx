import Link from "@/componentes/ui/Enlace";
import { Avatar } from "@/componentes/ui/Avatar";
import { importe } from "@/dominio/local";
import type { Oferta } from "@/lib/mentorias";
import { precioCurso } from "@/lib/precios";

/** Oferta de mentoría. `compacta` es la que va dentro de un curso o un perfil, donde ya se sabe quién enseña. */
export async function TarjetaMentoria({ oferta: o, compacta }: { oferta: Oferta; compacta?: boolean }) {
  const precio = await precioCurso(o);
  return (
    <Link href={`/mentoria/${o.id}`} className="mentoria-tarjeta">
      {!compacta && <Avatar nombre={o.perfiles?.nombre} foto={o.perfiles?.avatar_url} t={52} />}
      <span>
        <strong>{compacta ? "Mentoría uno a uno" : o.perfiles?.nombre || "Docente"}</strong>
        <small>{compacta ? "Videollamada privada para que te corrija tu trabajo" : [o.perfiles?.oficio, o.academias?.nombre].filter(Boolean).join(" · ")}</small>
      </span>
      <span className="precio"><b>{importe(precio.cobro)}</b><small>{o.duracion_min} min</small></span>
    </Link>
  );
}

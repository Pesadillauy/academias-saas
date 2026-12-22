import Link from "@/componentes/ui/Enlace";
import { conBase } from "@/lib/rutas";

/** Tarjeta grande del inicio: foto de fondo, título y una acción. */
export function Clase({ href, foto, titulo, detalle, avance, accion }: { href: string; foto?: string | null; titulo: string; detalle: string; avance?: number; accion: string }) {
  return (
    <Link className="clase" href={href} style={foto ? { backgroundImage: `linear-gradient(transparent 25%,#0b0c0ee8 82%),url(${JSON.stringify(conBase(foto))})` } : undefined}>
      <span><strong>{titulo}</strong><small>{detalle}</small>{avance !== undefined && <i><b style={{ width: `${avance * 100}%` }} /></i>}</span>
      <em>{accion}</em>
    </Link>
  );
}

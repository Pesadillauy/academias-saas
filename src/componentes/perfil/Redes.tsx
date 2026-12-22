import Link from "@/componentes/ui/Enlace";
import { Icono } from "@/componentes/ui/Icono";
import type { EnlaceRed } from "@/dominio/redes";
import "./perfil.css";

/** Botones a las redes, la página propia y el mapa. Van debajo de la presentación. */
export function Redes({ enlaces, mapa, verLocal }: { enlaces: EnlaceRed[]; mapa?: string | null; /** Dónde se ve el local dentro de PulsoLook. */ verLocal?: string | null }) {
  if (!enlaces.length && !mapa && !verLocal) return null;
  return (
    <ul className="redes" aria-label="Redes y contacto">
      {enlaces.map((e) => (
        <li key={e.red}><a href={e.href} target="_blank" rel="noopener noreferrer"><Icono n={e.red} /><span><small>{e.nombre}</small>{e.texto}</span></a></li>
      ))}
      {mapa && <li><a href={mapa} target="_blank" rel="noopener noreferrer"><Icono n="lugar" /><span><small>El local</small>Cómo llegar</span></a></li>}
      {verLocal && <li><Link href={verLocal}><Icono n="lugar" /><span><small>El local</small>Fotos y dirección</span></Link></li>}
    </ul>
  );
}

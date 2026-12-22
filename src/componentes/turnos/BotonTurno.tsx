import Link from "@/componentes/ui/Enlace";
import { Icono } from "@/componentes/ui/Icono";
import "./turnos.css";

/** Botón del perfil o la academia. No dibuja nada si no recibe turnos. */
export function BotonTurno({ href }: { href: string | null }) {
  return href && <Link className="boton-turno" href={href}><Icono n="agenda" />Reservar turno</Link>;
}

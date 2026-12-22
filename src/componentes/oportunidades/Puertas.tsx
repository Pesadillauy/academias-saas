import Link from "@/componentes/ui/Enlace";
import { conBase } from "@/lib/rutas";
import "./oportunidades.css";

const fondo = (foto: string) => ({ backgroundImage: `linear-gradient(#0b0c0e26,#0b0c0ed9 55%,#0b0c0ef2),url(${conBase(foto)})` });

/** Entrada a Modelos y trabajo para quien todavía no tiene cuenta. */
export function Puertas() {
  return (
    <section className="op-puertas" aria-label="Modelos y trabajo">
      <Link href="/oportunidades?tipo=modelo" style={fondo("/landing/cursos/peluqueria-femenina-2.jpg")}><h2>Prestate como modelo</h2><p>Estudiantes de tu zona buscan con quién practicar cortes, color, uñas y maquillaje.</p></Link>
      <Link href="/oportunidades?tipo=empleo" style={fondo("/landing/cursos/barberia-2.jpg")}><h2>Encontrá trabajo en el oficio</h2><p>Puestos y sillones en alquiler. Mostrá tus certificados y tus trabajos al postularte.</p></Link>
    </section>
  );
}

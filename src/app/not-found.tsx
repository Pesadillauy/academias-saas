import Link from "@/componentes/ui/Enlace";

export const metadata = { title: "Página no encontrada" };

export default function NoEncontrada() {
  return <div className="vista"><div className="feed-aviso"><h2>No encontramos esta página</h2><p>Puede que el enlace haya cambiado o que el contenido ya no esté publicado.</p><Link className="primary-link" href="/">Ir al inicio</Link></div></div>;
}

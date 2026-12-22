import Link from "@/componentes/ui/Enlace";
import { CambiarCookies } from "@/componentes/cuidado/AvisoCookies";
import { SelectorIdioma } from "@/componentes/comun/SelectorIdioma";
import { Logo } from "@/componentes/marca/Logo";
import { env } from "@/lib/env";

const ENLACES = [
  ["Términos", "/legales/terminos"], ["Privacidad", "/legales/privacidad"], ["Reembolsos", "/legales/reembolsos"],
  ["Cobros a docentes", "/legales/mandato"], ["Derechos de autor", "/legales/derechos"],
] as const;

export function Pie() {
  return (
    <footer className="pie">
      <div><Logo /><p>El ritmo detrás de cada look.</p><SelectorIdioma /></div>
      <nav aria-label="Información">
        {/* La ley 17.250 (artículo 16) pide este nombre exacto y que se vea desde la portada. */}
        <Link className="boton-arrepentimiento" href="/arrepentimiento">Botón de arrepentimiento</Link>
        {env.FOUNDER_PASS === "1" && <Link href="/fundadores">Enseñar en PulsoLook</Link>}
        <Link href="/oportunidades">Modelos y trabajo</Link>
        <Link href="/tienda">Tienda</Link>
        <Link href="/vender">Vender en PulsoLook</Link>
        <Link href="/ayuda">Ayuda y reclamos</Link>
        <Link href="/desafios">Desafío de la semana</Link>
        <Link href="/guias">Guías del oficio</Link>
        <Link className="solo-navegador" href="/instalar">Instalar en el celular</Link>
        {ENLACES.map(([t, h]) => <Link key={h} href={h}>{t}</Link>)}
        <CambiarCookies />
      </nav>
    </footer>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

const prueba = "https://academias-prueba-c-21d5.dancingflora32.chatgpt.site/";

export function InicioAcademia({ sesion, children }: { sesion: boolean; children: ReactNode }) {
  const [academia, setAcademia] = useState(false);
  useEffect(() => {
    function actualizar() {
      setAcademia(["#academia", "#planes", "#explorar", "#instructores", "#como-funciona"].includes(location.hash));
    }
    actualizar();
    window.addEventListener("hashchange", actualizar);
    return () => window.removeEventListener("hashchange", actualizar);
  }, []);

  if (academia) return <>
    <a href="#inicio" className="block bg-[#141519] py-3 text-center text-sm font-semibold text-[#c6fa63]" onClick={()=>window.scrollTo(0,0)}>Volver a la portada interactiva</a>
    {children}
  </>;
  return (
    <section className="flex h-dvh flex-col bg-[#101113] text-white">
      <nav aria-label="Academia" className="flex min-h-11 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#191b1f] px-3 text-xs font-semibold sm:justify-center sm:gap-8 sm:text-sm">
        <a className="flex min-h-11 items-center text-[#c6fa63]" href="#academia">Academia</a>
        <Link className="flex min-h-11 items-center" href="/explorar">Cursos</Link>
        <Link className="flex min-h-11 items-center" href="/comunidad">Comunidad</Link>
        <Link className="flex min-h-11 items-center text-[#c6fa63]" href={sesion?"/mi-aprendizaje":"/ingresar"}>{sesion?"Mis clases":"Ingresar"}</Link>
      </nav>
      <div className="flex shrink-0 items-center justify-center gap-2 bg-[#242b20] px-1 py-1 text-center text-xs text-[#d4ebbb]">
        <span>Demo · Prácticas locales, sin sincronización</span>
        <a href={prueba} target="_blank" rel="noopener noreferrer" className="underline">Ampliar</a>
      </div>
      <iframe title="Academias · Prácticas interactivas" className="min-h-0 w-full flex-1 border-0"
        src={prueba} referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation" />
    </section>
  );
}

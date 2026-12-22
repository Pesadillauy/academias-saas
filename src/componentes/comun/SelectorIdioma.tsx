"use client";
import { usePathname } from "next/navigation";
import { enPortugues } from "@/idiomas/idioma";
import { conBase } from "@/lib/rutas";

// Cada idioma se escribe en su idioma, para que lo encuentre quien no entiende el otro.
const IDIOMAS = [["es", "es", "Español"], ["pt", "pt-BR", "Português"]] as const;

/** Vuelve a abrir la página donde está, en el otro idioma. Es un enlace común para que cambien todos los textos. */
export function SelectorIdioma() {
  const ruta = usePathname();
  const actual = enPortugues() ? "pt" : "es";
  return (
    <nav className="idiomas" aria-label="Idioma">
      {IDIOMAS.map(([id, lang, nombre]) => (
        <a key={id} lang={lang} hrefLang={lang} aria-current={id === actual ? "true" : undefined} href={conBase(`/${id}${ruta === "/" ? "" : ruta}`)}
          onClick={(e) => { e.currentTarget.search = location.search; }}>{nombre}</a>
      ))}
    </nav>
  );
}

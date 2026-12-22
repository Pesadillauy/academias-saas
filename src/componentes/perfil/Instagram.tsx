"use client";
import { useEffect, useRef } from "react";
import "./perfil.css";

type ConInstagram = Window & { instgrm?: { Embeds: { process(): void } } };
const GUION = "https://www.instagram.com/embed.js";

/** Carga una sola vez el código oficial de Instagram, que convierte cada cita en la publicación. */
function dibujar() {
  const listo = (window as ConInstagram).instgrm;
  if (listo) return listo.Embeds.process();
  if (document.querySelector(`script[src="${GUION}"]`)) return;
  const s = document.createElement("script");
  s.src = GUION;
  s.async = true;
  document.body.append(s);
}

/**
 * Trabajos de Instagram dentro del perfil. No carga nada de Instagram hasta que la sección está por verse.
 * Si Instagram no responde o la cuenta es privada, queda el enlace.
 * Los valores ya vienen validados por normalizarRedes: solo letras, números, puntos y guiones.
 */
export function Instagram({ usuario, publicaciones }: { usuario?: string; publicaciones: string[] }) {
  const caja = useRef<HTMLDivElement>(null);
  const piezas = [...publicaciones.map((p) => ({ ruta: p, texto: "Ver este trabajo en Instagram" })), ...(usuario ? [{ ruta: usuario, texto: `Ver los trabajos de @${usuario} en Instagram` }] : [])];
  useEffect(() => {
    const ojo = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      ojo.disconnect();
      dibujar();
    }, { rootMargin: "300px" });
    ojo.observe(caja.current!);
    return () => ojo.disconnect();
  }, []);
  return (
    <div className="instagram" ref={caja}>
      {piezas.map(({ ruta, texto }) => {
        const url = `https://www.instagram.com/${ruta}/`;
        // El código de Instagram reemplaza la cita por su cuadro: React no tiene que seguir esos nodos.
        return <div key={ruta} dangerouslySetInnerHTML={{ __html: `<blockquote class="instagram-media" data-instgrm-permalink="${url}" data-instgrm-version="14"><a href="${url}" target="_blank" rel="noopener noreferrer">${texto}</a></blockquote>` }} />;
      })}
    </div>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { EVENTO_PERMISO } from "@/dominio/cookies";
import { haySesion, permisoCookies } from "@/lib/permiso-cookies";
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
 * Trabajos de Instagram dentro del perfil. No carga nada de Instagram hasta que la sección está por verse, y a quien
 * navega sin cuenta ni aceptó cookies le pide un toque: Instagram recibe datos de su visita.
 * Si Instagram no responde o la cuenta es privada, queda el enlace.
 * Los valores ya vienen validados por normalizarRedes: solo letras, números, puntos y guiones.
 */
export function Instagram({ usuario, publicaciones }: { usuario?: string; publicaciones: string[] }) {
  const caja = useRef<HTMLDivElement>(null);
  const piezas = [...publicaciones.map((p) => ({ ruta: p, texto: "Ver este trabajo en Instagram" })), ...(usuario ? [{ ruta: usuario, texto: `Ver los trabajos de @${usuario} en Instagram` }] : [])];
  const [preguntar, setPreguntar] = useState(false), [mostrar, setMostrar] = useState(false);
  useEffect(() => {
    const revisar = () => {
      const puede = haySesion() || permisoCookies() === "si";
      setMostrar((antes) => antes || puede);
      setPreguntar(!puede);
    };
    revisar();
    addEventListener(EVENTO_PERMISO, revisar);
    return () => removeEventListener(EVENTO_PERMISO, revisar);
  }, []);
  useEffect(() => {
    if (!mostrar) return;
    const ojo = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      ojo.disconnect();
      dibujar();
    }, { rootMargin: "300px" });
    ojo.observe(caja.current!);
    return () => ojo.disconnect();
  }, [mostrar]);
  return (
    <div className="instagram" ref={caja}>
      {preguntar && !mostrar && <div><button type="button" className="boton" onClick={() => setMostrar(true)}>Ver los trabajos acá</button><p className="mt-2 text-xs text-suave">Los muestra Instagram, que recibe datos de tu visita y puede usar sus cookies.</p></div>}
      {piezas.map(({ ruta, texto }) => {
        const url = `https://www.instagram.com/${ruta}/`;
        // El código de Instagram reemplaza la cita por su cuadro: React no tiene que seguir esos nodos.
        return <div key={ruta} dangerouslySetInnerHTML={{ __html: `<blockquote class="instagram-media" data-instgrm-permalink="${url}" data-instgrm-version="14"><a href="${url}" target="_blank" rel="noopener noreferrer">${texto}</a></blockquote>` }} />;
      })}
    </div>
  );
}

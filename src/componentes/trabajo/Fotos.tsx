/* eslint-disable @next/next/no-img-element -- URLs firmadas que vencen */
"use client";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { Icono } from "@/componentes/ui/Icono";

/** Una o varias fotos que se pasan con el dedo. Dos toques seguidos dan me gusta. */
export function Fotos({ urls, alt, prioridad, alDobleToque, children }: { urls: string[]; alt: string; prioridad?: boolean; alDobleToque: () => void; children?: ReactNode }) {
  const tira = useRef<HTMLDivElement>(null);
  const ultimo = useRef(0);
  const [actual, setActual] = useState(0);
  // Todas comparten la proporción de la primera, así la tarjeta no salta al pasar.
  const [forma, setForma] = useState(0.8);
  const medir = (img: HTMLImageElement) => { if (img.naturalWidth) setForma(Math.min(1.91, Math.max(0.75, img.naturalWidth / img.naturalHeight))); };
  // Si la foto terminó de cargar antes que la página, su aviso de carga ya pasó.
  const primera = useCallback((img: HTMLImageElement | null) => { if (img?.complete) medir(img); }, []);
  const [latido, setLatido] = useState(0);
  const varias = urls.length > 1;
  const ir = (n: number) => tira.current?.scrollTo({ left: n * tira.current.clientWidth, behavior: "smooth" });
  function tocar(e: React.MouseEvent) {
    const seguido = e.timeStamp - ultimo.current < 320;
    ultimo.current = seguido ? 0 : e.timeStamp;
    if (!seguido) return;
    alDobleToque();
    setLatido((n) => n + 1);
  }
  if (!urls.length) return <div className="trabajo-foto"><p>Foto no disponible</p>{children}</div>;
  return (
    <div className="trabajo-foto" data-varias={varias || undefined}>
      <div ref={tira} className="tira" onClick={tocar} style={varias ? { aspectRatio: forma } : undefined}
        {...(varias && { role: "group", "aria-label": `${urls.length} fotos`, tabIndex: 0 })}
        onScroll={(e) => setActual(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {urls.map((u, i) => <img key={i} src={u} alt={varias ? `${alt} (foto ${i + 1} de ${urls.length})` : alt} draggable={false} loading={prioridad && !i ? "eager" : "lazy"}
          ref={varias && !i ? primera : undefined} onLoad={varias && !i ? (e) => medir(e.currentTarget) : undefined} />)}
      </div>
      {varias && <>
        <span className="cuenta" aria-hidden>{actual + 1}/{urls.length}</span>
        {actual > 0 && <button type="button" className="paso" aria-label="Foto anterior" onClick={() => ir(actual - 1)}><Icono n="atras" t={18} /></button>}
        {actual < urls.length - 1 && <button type="button" className="paso sig" aria-label="Foto siguiente" onClick={() => ir(actual + 1)}><Icono n="flecha" t={18} /></button>}
      </>}
      {latido > 0 && <span key={latido} className="latido" aria-hidden><Icono n="corazon" t={96} lleno /></span>}
      {children}
    </div>
  );
}


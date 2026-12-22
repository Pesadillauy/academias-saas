"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { conBase } from "@/lib/rutas";

/** Promo de marca en la portada para quien todavía no ingresó. Se reproduce una vez y queda en el logo. */
export function Presentacion() {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Espera a que termine el splash si se está mostrando.
    const espera = setTimeout(() => void video.current?.play().catch(() => {}), document.documentElement.dataset.splash ? 0 : 1900);
    return () => clearTimeout(espera);
  }, []);
  return (
    <section className="pl-promo">
      <video ref={video} muted playsInline preload="metadata" poster={conBase("/marca/promo-poster.jpg")} src={conBase("/marca/promo.mp4")} aria-label="PulsoLook: barbería, peluquería, colorimetría, uñas y estética en un solo lugar" />
      <div><p>Cursos, academias y trabajos de barbería, peluquería, colorimetría, uñas y estética.</p><Link className="primary-link" href="/registro">Crear cuenta</Link></div>
    </section>
  );
}

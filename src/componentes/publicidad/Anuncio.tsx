"use client";
import Link from "@/componentes/ui/Enlace";
import { useEffect, useRef, type ReactNode } from "react";
import { registrarAnuncio } from "@/acciones/publicidad";

/** Enlace de un anuncio. Con cuenta, avisa cuando se vio al menos un segundo y cuando se toca. */
export function Anuncio({ href, academia, curso, cuenta, children }: { href: string; academia: string; curso: string | null; cuenta: boolean; children: ReactNode }) {
  const enlace = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (!cuenta || !enlace.current) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    const mira = new IntersectionObserver(([e]) => {
      clearTimeout(id);
      if (e.isIntersecting) id = setTimeout(() => { mira.disconnect(); registrarAnuncio(academia, curso, false).catch(() => {}); }, 1000);
    }, { threshold: 0.6 });
    mira.observe(enlace.current);
    return () => { clearTimeout(id); mira.disconnect(); };
  }, [academia, curso, cuenta]);
  return <Link ref={enlace} href={href} className="destacado" onClick={() => { if (cuenta) registrarAnuncio(academia, curso, true).catch(() => {}); }}>{children}</Link>;
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icono } from "@/componentes/ui/Icono";
import { conBase } from "@/lib/rutas";

const CAMBIO = "pulsolook:avisos";
/** Pide de nuevo las cantidades, por ejemplo después de leer la actividad. */
export const avisosCambiaron = () => void window.dispatchEvent(new Event(CAMBIO));

/** Acceso a la actividad con la cantidad sin ver. Se actualiza al navegar, al volver a la pestaña y cada minuto. */
export function Avisos() {
  const path = usePathname();
  const [n, setN] = useState(0);
  useEffect(() => {
    const corte = new AbortController();
    const pedir = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(conBase("/api/avisos"), { signal: corte.signal, cache: "no-store" });
        if (r.ok) setN((await r.json()).actividad);
      } catch {}
    };
    void pedir();
    const cada = setInterval(pedir, 60000);
    window.addEventListener(CAMBIO, pedir);
    document.addEventListener("visibilitychange", pedir);
    return () => { corte.abort(); clearInterval(cada); window.removeEventListener(CAMBIO, pedir); document.removeEventListener("visibilitychange", pedir); };
  }, [path]);
  return (
    <Link className="campana" href="/actividad" aria-label={n ? `Actividad: ${n} sin ver` : "Actividad"} aria-current={path === "/actividad" ? "page" : undefined}>
      <Icono n="corazon" t={25} />{n > 0 && <b aria-hidden>{n > 9 ? "9+" : n}</b>}
    </Link>
  );
}

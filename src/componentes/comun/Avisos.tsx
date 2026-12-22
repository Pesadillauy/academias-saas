"use client";
import Link from "@/componentes/ui/Enlace";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { renovarAvisos } from "@/componentes/avisos/suscripcion";
import { Icono } from "@/componentes/ui/Icono";
import { conBase } from "@/lib/rutas";

const CAMBIO = "pulsolook:avisos";
/** Pide de nuevo las cantidades, por ejemplo después de leer la actividad. */
export const avisosCambiaron = () => void window.dispatchEvent(new Event(CAMBIO));

/** Accesos a la actividad y a los mensajes con lo que falta ver. Se actualiza al navegar, al volver a la pestaña y cada minuto. */
export function Avisos() {
  const path = usePathname();
  const [n, setN] = useState({ actividad: 0, mensajes: 0 });
  useEffect(() => {
    const corte = new AbortController();
    const pedir = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(conBase("/api/avisos"), { signal: corte.signal, cache: "no-store" });
        if (r.ok) setN(await r.json());
      } catch {}
    };
    void pedir();
    const cada = setInterval(pedir, 60000);
    window.addEventListener(CAMBIO, pedir);
    document.addEventListener("visibilitychange", pedir);
    return () => { corte.abort(); clearInterval(cada); window.removeEventListener(CAMBIO, pedir); document.removeEventListener("visibilitychange", pedir); };
  }, [path]);
  useEffect(() => {
    void renovarAvisos();
    // El service worker avisa que llegó algo mientras la página está abierta.
    const llego = (e: MessageEvent) => { if (e.data === CAMBIO) avisosCambiaron(); };
    navigator.serviceWorker?.addEventListener("message", llego);
    return () => navigator.serviceWorker?.removeEventListener("message", llego);
  }, []);
  const acceso = (href: string, icono: "corazon" | "enviar", nombre: string, cantidad: number) => (
    <Link className="campana" href={href} aria-label={cantidad ? `${nombre}: ${cantidad} sin ver` : nombre} aria-current={path === href ? "page" : undefined}>
      <Icono n={icono} t={25} />{cantidad > 0 && <b aria-hidden>{cantidad > 9 ? "9+" : cantidad}</b>}
    </Link>
  );
  return <>{acceso("/actividad", "corazon", "Actividad", n.actividad)}{acceso("/mensajes", "enviar", "Mensajes", n.mensajes)}</>;
}

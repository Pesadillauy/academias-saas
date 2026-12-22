"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { elegirCookies } from "@/acciones/cookies";
import Link from "@/componentes/ui/Enlace";
import { EVENTO_ELEGIR, EVENTO_PERMISO, PARAMETRO_ANUNCIO } from "@/dominio/cookies";
import { haySesion, permisoCookies } from "@/lib/permiso-cookies";

/** El anuncio por el que llegó. Queda solo en memoria hasta que responda. */
let anuncio: string | undefined;

/** Aviso de cookies: decir que no es tan fácil como aceptar, y se puede cambiar desde el pie. */
export function AvisoCookies() {
  const ruta = usePathname(), router = useRouter();
  const [ver, setVer] = useState(false), [guardando, setGuardando] = useState(false), [falla, setFalla] = useState(false);
  useEffect(() => {
    const url = new URL(location.href), llego = url.searchParams.get(PARAMETRO_ANUNCIO);
    if (llego) {
      anuncio = llego;
      url.searchParams.delete(PARAMETRO_ANUNCIO);
      router.replace(ruta + url.search, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- las cookies solo se pueden leer en el navegador.
    setVer(!permisoCookies() && !haySesion());
  }, [ruta, router]);
  useEffect(() => {
    const abrir = () => setVer(true);
    addEventListener(EVENTO_ELEGIR, abrir);
    return () => removeEventListener(EVENTO_ELEGIR, abrir);
  }, []);
  if (!ver) return null;
  const responder = async (si: boolean) => {
    setGuardando(true); setFalla(false);
    try {
      await elegirCookies(si, anuncio);
      anuncio = undefined;
      setVer(false);
      dispatchEvent(new Event(EVENTO_PERMISO));
    } catch { setFalla(true); }
    setGuardando(false);
  };
  return (
    <div className="aviso-cookies" role="region" aria-label="Aviso de cookies">
      <p>Usamos cookies necesarias para que la página funcione. ¿Aceptás otras para recordar qué rubros mirás y si llegaste por un anuncio, y así mostrarte lo que te interesa? <Link href="/legales/privacidad">Más información</Link>{falla && <strong role="alert"> No pudimos guardarlo. Probá de nuevo.</strong>}</p>
      <div><button type="button" disabled={guardando} onClick={() => responder(false)}>No</button><button type="button" disabled={guardando} onClick={() => responder(true)}>Sí</button></div>
    </div>
  );
}

export function CambiarCookies() {
  return <button type="button" onClick={() => dispatchEvent(new Event(EVENTO_ELEGIR))}>Cookies</button>;
}

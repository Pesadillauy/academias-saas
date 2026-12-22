"use client";
import { useEffect } from "react";
import { registrarVista } from "@/acciones/gustos";
import { EVENTO_PERMISO } from "@/dominio/cookies";
import { COOKIE_GUSTOS, sumarVista } from "@/dominio/gustos";
import { leerCookie, permisoCookies } from "@/lib/permiso-cookies";

const ESPERA = 3000;
const guardar = (nombre: string, valor: string, segundos: number) => { document.cookie = `${nombre}=${valor}; Max-Age=${segundos}; Path=${process.env.NEXT_PUBLIC_BASE_PATH || "/"}; SameSite=Lax`; };

/** Cuenta que esta persona miró algo de un rubro, si se queda unos segundos. Sin cuenta, solo si aceptó las cookies. */
export function Vista({ rubro, cuenta }: { rubro: string; cuenta: boolean }) {
  useEffect(() => {
    const anotar = () => { if (permisoCookies() === "si") guardar(COOKIE_GUSTOS, sumarVista(leerCookie(COOKIE_GUSTOS), rubro), 7776000); };
    const id = setTimeout(() => {
      if (cuenta) return void registrarVista(rubro).catch(() => {});
      if (permisoCookies()) anotar();
      else addEventListener(EVENTO_PERMISO, anotar, { once: true });
    }, ESPERA);
    return () => { clearTimeout(id); removeEventListener(EVENTO_PERMISO, anotar); };
  }, [rubro, cuenta]);
  return null;
}

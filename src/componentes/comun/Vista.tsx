"use client";
import { useEffect } from "react";
import { registrarVista } from "@/acciones/gustos";
import { COOKIE_GUSTOS, sumarVista } from "@/dominio/gustos";

const ESPERA = 3000;

/** Cuenta que esta persona miró algo de un rubro, si se queda unos segundos. No dibuja nada. */
export function Vista({ rubro, cuenta }: { rubro: string; cuenta: boolean }) {
  useEffect(() => {
    const id = setTimeout(() => {
      if (cuenta) return void registrarVista(rubro).catch(() => {});
      const previo = document.cookie.split("; ").find((c) => c.startsWith(COOKIE_GUSTOS + "="))?.slice(COOKIE_GUSTOS.length + 1);
      document.cookie = `${COOKIE_GUSTOS}=${sumarVista(previo, rubro)}; Max-Age=7776000; Path=${process.env.NEXT_PUBLIC_BASE_PATH || "/"}; SameSite=Lax`;
    }, ESPERA);
    return () => clearTimeout(id);
  }, [rubro, cuenta]);
  return null;
}

"use client";
import { useEffect, useState } from "react";
import { registrarVista } from "@/acciones/gustos";
import { COOKIE_GUSTOS, COOKIE_PERMISO_GUSTOS, sumarVista } from "@/dominio/gustos";

const ESPERA = 3000;
const leer = (nombre: string) => document.cookie.split("; ").find((c) => c.startsWith(nombre + "="))?.slice(nombre.length + 1);
const guardar = (nombre: string, valor: string, segundos: number) => { document.cookie = `${nombre}=${valor}; Max-Age=${segundos}; Path=${process.env.NEXT_PUBLIC_BASE_PATH || "/"}; SameSite=Lax`; };
const anotar = (rubro: string) => guardar(COOKIE_GUSTOS, sumarVista(leer(COOKIE_GUSTOS), rubro), 7776000);

/** Cuenta que esta persona miró algo de un rubro, si se queda unos segundos. Sin cuenta, primero pide permiso para recordarlo. */
export function Vista({ rubro, cuenta }: { rubro: string; cuenta: boolean }) {
  const [preguntar, setPreguntar] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => {
      if (cuenta) return void registrarVista(rubro).catch(() => {});
      const permiso = leer(COOKIE_PERMISO_GUSTOS);
      if (permiso === "si") anotar(rubro);
      else if (!permiso) {
        // Quien ya tenía la cookie de antes tampoco había dado permiso: se borra hasta que responda.
        if (leer(COOKIE_GUSTOS)) guardar(COOKIE_GUSTOS, "", 0);
        setPreguntar(true);
      }
    }, ESPERA);
    return () => clearTimeout(id);
  }, [rubro, cuenta]);
  if (!preguntar) return null;
  const responder = (si: boolean) => {
    guardar(COOKIE_PERMISO_GUSTOS, si ? "si" : "no", si ? 7776000 : 15552000);
    if (si) anotar(rubro);
    setPreguntar(false);
  };
  return (
    <div className="aviso-gustos" role="region" aria-label="Permiso para recordar tus gustos">
      <p>¿Recordamos en este navegador qué rubros mirás, para mostrarte primero cursos y publicidad de eso? <a href={(process.env.NEXT_PUBLIC_BASE_PATH || "") + "/legales/privacidad"}>Más información</a></p>
      <div><button type="button" onClick={() => responder(false)}>No</button><button type="button" onClick={() => responder(true)}>Sí</button></div>
    </div>
  );
}

"use client";
import { useEffect } from "react";
import { marcarActividadLeida } from "@/acciones/interactuar";
import { avisosCambiaron } from "@/componentes/comun/Avisos";

/** Marca la actividad como vista. Lo nuevo sigue resaltado en esta visita porque la página no se vuelve a pedir. */
export function Leida({ hay }: { hay: boolean }) {
  useEffect(() => {
    if (hay) marcarActividadLeida().then(avisosCambiaron).catch(() => {});
  }, [hay]);
  return null;
}

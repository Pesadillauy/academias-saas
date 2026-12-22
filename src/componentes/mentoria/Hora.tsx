"use client";
import { useSyncExternalStore } from "react";

const nada = () => () => {};
const URUGUAY = "America/Montevideo";
/** Zona del dispositivo. En el servidor, la de Uruguay. */
export const useZona = () => useSyncExternalStore(nada, () => Intl.DateTimeFormat().resolvedOptions().timeZone || URUGUAY, () => URUGUAY);

/** Fecha y hora en la zona de quien mira: docente y alumno pueden estar en países distintos. */
export function Hora({ inicio, fin }: { inicio: string; fin?: string }) {
  const timeZone = useZona();
  const hora = (f: string) => new Date(f).toLocaleTimeString("es-UY", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone });
  const dia = new Date(inicio).toLocaleDateString("es-UY", { weekday: "long", day: "numeric", month: "long", timeZone });
  return <time dateTime={inicio}>{dia[0].toUpperCase() + dia.slice(1)}, <span className="whitespace-nowrap">{hora(inicio)}{fin && ` a ${hora(fin)}`}</span></time>;
}

"use client";
import { useSyncExternalStore } from "react";
import { dentroDeOtraApp, telefonoDe, toca, type Telefono } from "@/dominio/instalacion";

type Permiso = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
declare global {
  interface Window { plInstalar?: Permiso | null }
}

const CERRADA = "pl:instalar-cerrada";
const CAMBIO = "pl:instalar";

export type Instalacion = {
  telefono: Telefono;
  /** Abierta desde el ícono, ya instalada. */
  instalada: boolean;
  /** El navegador ofrece instalar con un toque (Chrome, Edge y Samsung Internet). */
  directa: boolean;
  /** Dentro de Instagram, Facebook o TikTok: primero hay que pasar al navegador. */
  otraApp: boolean;
  /** Corresponde mostrar la invitación. */
  invitar: boolean;
};

let guardada: Instalacion | null = null;

function leer(): Instalacion {
  const agente = navigator.userAgent;
  const telefono = telefonoDe(agente, navigator.maxTouchPoints);
  const instalada = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  const directa = !!window.plInstalar;
  let cerrada: string | null = null;
  try { cerrada = localStorage.getItem(CERRADA); } catch {}
  const nueva: Instalacion = { telefono, instalada, directa, otraApp: dentroDeOtraApp(agente), invitar: !instalada && (directa || telefono === "iphone") && toca(cerrada, Date.now()) };
  // useSyncExternalStore necesita el mismo objeto mientras nada cambie.
  if (!guardada || (Object.keys(nueva) as (keyof Instalacion)[]).some((k) => guardada![k] !== nueva[k])) guardada = nueva;
  return guardada;
}

function escuchar(avisar: () => void) {
  addEventListener(CAMBIO, avisar);
  return () => removeEventListener(CAMBIO, avisar);
}

/** null en el servidor y hasta que carga la página. */
export function useInstalacion(): Instalacion | null {
  return useSyncExternalStore(escuchar, leer, () => null);
}

export function cerrarInvitacion() {
  try { localStorage.setItem(CERRADA, String(Date.now())); } catch {}
  dispatchEvent(new Event(CAMBIO));
}

/** Abre el cartel de instalación del navegador. Cada permiso sirve una sola vez. */
export async function instalar() {
  const permiso = window.plInstalar;
  if (!permiso) return;
  await permiso.prompt();
  const { outcome } = await permiso.userChoice;
  window.plInstalar = null;
  if (outcome === "dismissed") cerrarInvitacion();
  else dispatchEvent(new Event(CAMBIO));
}

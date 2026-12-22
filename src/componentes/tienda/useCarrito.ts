"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { MAX_CARRITO, MAX_UNIDADES, leerCarrito } from "@/dominio/tienda";

const CLAVE = "pulso:carrito", CAMBIO = "pulso:carrito";
let memoria: string | null = null;   // si el navegador no deja guardar, dura lo que la visita
const leer = () => { try { return localStorage.getItem(CLAVE) ?? memoria; } catch { return memoria; } };
function escuchar(avisar: () => void) {
  addEventListener("storage", avisar);
  addEventListener(CAMBIO, avisar);
  return () => { removeEventListener("storage", avisar); removeEventListener(CAMBIO, avisar); };
}

/** El carrito vive en este navegador: no pide cuenta y PulsoLook no lo guarda. */
export function useCarrito() {
  const guardado = useSyncExternalStore(escuchar, leer, () => null);
  const items = useMemo(() => leerCarrito(guardado), [guardado]);
  const cambiar = useCallback((id: string, unidades: number) => {
    const { [id]: antes, ...resto } = leerCarrito(leer());
    if (unidades > 0 && antes === undefined && Object.keys(resto).length >= MAX_CARRITO) return false;
    memoria = JSON.stringify(unidades > 0 ? { ...resto, [id]: Math.min(unidades, MAX_UNIDADES) } : resto);
    try { localStorage.setItem(CLAVE, memoria); } catch { /* queda en memoria */ }
    dispatchEvent(new Event(CAMBIO));
    return true;
  }, []);
  return { items, cambiar, unidades: Object.values(items).reduce((n, x) => n + x, 0) };
}

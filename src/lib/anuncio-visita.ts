import { useSyncExternalStore } from "react";

/**
 * El anuncio por el que llegó, solo en el navegador. Vive en la memoria de la pestaña: no se guarda nada en el aparato,
 * y se pierde al recargar o cerrar. Si la persona ingresa en la misma visita, los formularios lo mandan y queda en su cuenta.
 */
let anuncio = "";
const oyentes = new Set<() => void>();

export const anuncioDeVisita = () => anuncio;
export function anotarAnuncio(id: string) {
  anuncio = id;
  oyentes.forEach((f) => f());
}
const escuchar = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
export const useAnuncioDeVisita = () => useSyncExternalStore(escuchar, anuncioDeVisita, () => "");

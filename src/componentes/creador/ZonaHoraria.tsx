"use client";
import { useSyncExternalStore } from "react";

const sinSuscripcion = () => () => {};

/** Envía el desfase horario del navegador para interpretar datetime-local en el servidor. */
export function ZonaHoraria() {
  const desfase = useSyncExternalStore(sinSuscripcion, () => String(new Date().getTimezoneOffset()), () => "0");
  return <input type="hidden" name="zona" value={desfase} />;
}

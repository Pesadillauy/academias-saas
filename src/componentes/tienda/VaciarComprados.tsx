"use client";
import { useEffect } from "react";
import { useCarrito } from "./useCarrito";

/** Al volver de pagar, saca del carrito lo que ya se compró. No dibuja nada. */
export function VaciarComprados({ ids }: { ids: string[] }) {
  const { cambiar } = useCarrito(), lista = ids.join();
  useEffect(() => { lista.split(",").forEach((id) => cambiar(id, 0)); }, [lista, cambiar]);
  return null;
}

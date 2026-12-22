"use client";
import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * El enlace de toda la página. Next pide de antemano cada enlace que aparece en pantalla, pero como nuestras páginas
 * se arman para cada persona solo trae la pantalla de carga: eran decenas de pedidos que tapaban la conexión del celular
 * justo cuando alguien tocaba algo. Acá no se pide nada de antemano, salvo al pasar el mouse por arriba.
 *
 * Con `prefetch` se trae la página entera y al tocar abre al instante: solo para la barra principal.
 */
export default function Enlace({ prefetch, onMouseEnter, ...resto }: ComponentProps<typeof Link>) {
  const [cerca, setCerca] = useState(false);
  return <Link {...resto} prefetch={prefetch ?? cerca} onMouseEnter={(e) => { setCerca(true); onMouseEnter?.(e); }} />;
}

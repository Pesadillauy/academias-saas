"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** La home tiene su propia navbar flotante: la cabecera global se oculta ahí. */
export function OcultarEnInicio({ children }: { children: ReactNode }) {
  return usePathname() === "/" ? null : children;
}

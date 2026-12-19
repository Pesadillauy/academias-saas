"use client";
import { useFormStatus } from "react-dom";
import type { ComponentProps } from "react";
import { Boton } from "@/componentes/ui/basicos";

/** Botón de submit que se deshabilita mientras corre su propia acción. */
export function BotonEnvio({ children, textoCargando = "Guardando…", ...p }: ComponentProps<typeof Boton> & { textoCargando?: string }) {
  const { pending } = useFormStatus();
  return (
    <Boton type="submit" disabled={pending || p.disabled} {...p}>
      {pending ? textoCargando : children}
    </Boton>
  );
}

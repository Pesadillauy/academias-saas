"use client";
import { useEffect, type ReactNode } from "react";
import { contar } from "./contar";

/** Enlace al WhatsApp o a la página del vendedor. Cuenta la consulta de cada producto. */
export function Contacto({ href, productos, tipo, className, children }: { href: string; productos: string[]; tipo: "whatsapp" | "sitio"; className: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className={className} onClick={() => productos.forEach((id) => contar(id, tipo))}>{children}</a>;
}

/** Cuenta que abrieron el producto si se quedan un momento. No dibuja nada. */
export function ContarVista({ id }: { id: string }) {
  useEffect(() => {
    const t = setTimeout(() => contar(id, "vista"), 1000);
    return () => clearTimeout(t);
  }, [id]);
  return null;
}

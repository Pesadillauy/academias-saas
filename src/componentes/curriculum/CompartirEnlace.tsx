"use client";
import { useState } from "react";
import { Icono } from "@/componentes/ui/Icono";
import { conBase } from "@/lib/rutas";

/** Copia el enlace o abre el menú de compartir del teléfono. */
export function CompartirEnlace({ ruta, titulo }: { ruta: string; titulo: string }) {
  const [aviso, setAviso] = useState("");
  const url = () => location.origin + conBase(ruta);
  async function copiar() {
    try { await navigator.clipboard.writeText(url()); setAviso("Enlace copiado."); } catch { setAviso("No pudimos copiarlo. Copialo de acá: " + url()); }
  }
  async function compartir() {
    if (!navigator.share) return copiar();
    await navigator.share({ title: titulo, url: url() }).catch(() => {});
  }
  return (
    <>
      <button type="button" className="cv-boton" onClick={compartir}><Icono n="enviar" t={18} />Compartir</button>
      <button type="button" className="cv-boton" onClick={copiar}><Icono n="enlace" t={18} />Copiar enlace</button>
      <span role="status" className="cv-aviso">{aviso}</span>
    </>
  );
}

"use client";
import { useState } from "react";
import { Icono } from "@/componentes/ui/Icono";
import { textoInvitacion } from "@/dominio/invitaciones";

export function CompartirEnlace({ url, texto = textoInvitacion(url) }: { url: string; texto?: string }) {
  const [aviso, setAviso] = useState("");
  async function copiar() {
    try { await navigator.clipboard.writeText(url); setAviso("Enlace copiado."); } catch { setAviso("No pudimos copiarlo. Mantené apretado el enlace para copiarlo."); }
  }
  async function otraApp() {
    if (!navigator.share) return copiar();
    await navigator.share({ text: texto }).catch(() => {});
  }
  return (
    <div className="invitar-enlace">
      <h2>Tu enlace</h2>
      <p className="url">{url.replace(/^https?:\/\//, "")}</p>
      <div>
        <a className="boton" href={"https://wa.me/?text=" + encodeURIComponent(texto)} target="_blank" rel="noopener noreferrer"><Icono n="whatsapp" t={18} />Enviar por WhatsApp</a>
        <button type="button" className="boton-2" onClick={copiar}><Icono n="enlace" t={18} />Copiar</button>
        <button type="button" className="boton-2" onClick={otraApp}><Icono n="enviar" t={18} />Otra app</button>
      </div>
      <p role="status">{aviso}</p>
    </div>
  );
}

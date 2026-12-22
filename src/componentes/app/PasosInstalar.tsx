"use client";
import Link from "@/componentes/ui/Enlace";
import { useState, type ReactNode } from "react";
import { instalar, useInstalacion } from "./useInstalacion";

const COMPARTIR = "M12 3v12 M8 7l4-4 4 4 M6 11H5v10h14V11h-1";
const PUNTOS = "M12 5h.01M12 12h.01M12 19h.01";

function Dibujo({ d, grueso }: { d: string; grueso?: boolean }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={grueso ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
}

function Pasos({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section className="pasos"><h2>{titulo}</h2><ol>{children}</ol></section>;
}

const Iphone = () => (
  <Pasos titulo="En iPhone, desde Safari">
    <li><span>Tocá <b>Compartir</b> <Dibujo d={COMPARTIR} />. Si no lo ves, está dentro del botón de menú, al lado de la dirección.</span></li>
    <li><span>Bajá por la lista y tocá <b>Agregar a Inicio</b>. Si no aparece, tocá <b>Editar acciones</b> al final y sumalo.</span></li>
    <li><span>Dejá prendido <b>Abrir como app web</b> y tocá <b>Agregar</b>.</span></li>
  </Pasos>
);

const Android = () => (
  <Pasos titulo="En Android, desde Chrome">
    <li><span>Tocá los tres puntos <Dibujo d={PUNTOS} grueso /> de arriba a la derecha.</span></li>
    <li><span>Elegí <b>Agregar a la pantalla principal</b> o <b>Instalar app</b>.</span></li>
    <li><span>Confirmá con <b>Instalar</b>.</span></li>
  </Pasos>
);

function CopiarEnlace() {
  const [copiado, setCopiado] = useState(false);
  return <button className="boton" onClick={async () => { try { await navigator.clipboard.writeText(location.href); setCopiado(true); } catch {} }}>{copiado ? "Enlace copiado" : "Copiar enlace"}</button>;
}

export function PasosInstalar() {
  const inst = useInstalacion();
  if (inst?.instalada) return <div className="pasos-accion"><p>Ya la tenés instalada: la estás usando ahora.</p><Link className="boton" href="/">Ir al inicio</Link></div>;
  if (inst?.otraApp) return (
    <>
      <div className="pasos-accion"><p>Estás viendo PulsoLook dentro de otra app y desde acá no se puede instalar. Copiá el enlace y abrilo en {inst.telefono === "iphone" ? "Safari" : "Chrome"}.</p><CopiarEnlace /></div>
      {inst.telefono === "iphone" ? <Iphone /> : <Android />}
    </>
  );
  if (inst?.directa) return <div className="pasos-accion"><p>Se instala con un toque y ocupa muy poco lugar.</p><button className="boton" onClick={instalar}>Instalar PulsoLook</button></div>;
  if (inst?.telefono === "iphone") return <Iphone />;
  if (inst?.telefono === "android") return <Android />;
  return <><p className="pasos-nota">Abrí esta misma página en tu celular y seguí estos pasos.</p><Iphone /><Android /></>;
}

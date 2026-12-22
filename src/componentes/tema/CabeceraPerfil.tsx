import type { ReactNode } from "react";
import type { Estilo } from "@/dominio/estilo";
import { conBase } from "@/lib/rutas";

/** Portada, logo y nombre. El texto va siempre sobre el fondo del perfil, nunca sobre la foto. */
export function CabeceraPerfil({ estilo, nombre, detalle, logo, portada, persona = false, titulo: Titulo = "h1", children }: {
  estilo: Estilo; nombre: string; detalle?: ReactNode; logo?: string | null; portada?: string | null; persona?: boolean; titulo?: "h1" | "p"; children?: ReactNode;
}) {
  const foto = estilo.portada === "color" ? null : portada;
  return (
    <header>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {foto ? <img src={conBase(foto)} alt="" className="perfil-portada" /> : <div className="perfil-portada" />}
      <div className="perfil-cabeza">
        <div className="perfil-logo" data-imagen={logo ? "" : undefined} data-claro={logo && estilo.logo_claro ? "" : undefined} data-persona={persona ? "" : undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo ? <img src={conBase(logo)} alt="" /> : <span aria-hidden>{nombre.trim().slice(0, 1).toUpperCase()}</span>}
        </div>
        <div className="perfil-datos">
          <Titulo className="nombre">{nombre}</Titulo>
          {detalle && <p className="detalle">{detalle}</p>}
          {children}
        </div>
      </div>
    </header>
  );
}

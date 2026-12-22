import type { ReactNode } from "react";
import "./tienda.css";

export function LogoTienda({ nombre, url }: { nombre: string; url: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="logo-tienda" aria-hidden>{url ? <img src={url} alt="" /> : nombre.slice(0, 1).toUpperCase()}</span>;
}

export const Pronto = ({ children = "Próximamente" }: { children?: ReactNode }) => <span className="pronto">{children}</span>;

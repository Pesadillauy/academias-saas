import type { CSSProperties, ReactNode } from "react";
import { normalizarEstilo, paletaDe, type Estilo } from "@/dominio/estilo";
import { FUENTES } from "./fuentes";
import "./perfiles.css";

export type Tema = Estilo;
const RADIOS = { redondo: ["22px", "999px"], suave: ["12px", "12px"], recto: ["3px", "3px"] };

/** Aplica el estilo de una academia o perfil como variables CSS. Los colores salen ajustados para que siempre se lean. */
export function ProveedorTema({ tema, children, className = "", vistaPrevia = false }: { tema?: unknown; children: ReactNode; className?: string; vistaPrevia?: boolean }) {
  const e = normalizarEstilo(tema), p = paletaDe(e);
  if (!p) return <div className={className}>{children}</div>;
  const letra = e.letra ?? "moderna", [radio, radioBoton] = RADIOS[e.bordes ?? "redondo"];
  const estilo = {
    "--color-primario": p.boton, "--sobre-primario": p.sobreBoton,
    "--color-secundario": p.detalle, "--lima": p.detalle,
    "--color-acento": p.acento, "--sobre-acento": p.sobreAcento,
    "--fondo": p.fondo, "--tarjeta": p.tarjeta, "--borde": p.borde, "--suave": p.suave,
    "--banda": p.banda, "--sobre-banda": p.sobreBanda,
    "--radio": radio, "--radio-boton": radioBoton,
    ...(letra !== "moderna" && { "--font-jakarta": `var(--font-${letra})` }),
  } as CSSProperties;
  return <div style={estilo} data-letra={letra} className={`tema-propio ${vistaPrevia ? "" : "tema-pagina"} ${FUENTES[letra]} ${className}`}>{children}</div>;
}

import type { CSSProperties, ReactNode } from "react";

export interface Tema { primario?: string; secundario?: string; acento?: string; fondo?: string; texto?: string }

const hex = (v?: string) => (v && /^#[0-9a-fA-F]{6}$/.test(v) ? v : undefined);

/** Texto oscuro o blanco según la luminancia del fondo, para que siempre se lea. */
const sobre = (c: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? "#0b0c0e" : "#ffffff";
};

/** Aplica el tema de una academia como variables CSS (nada hardcodeado por rubro). */
export function ProveedorTema({ tema, children, className }: { tema?: Tema | null; children: ReactNode; className?: string }) {
  const estilo = {
    ...(hex(tema?.primario) && { "--color-primario": tema!.primario, "--sobre-primario": sobre(tema!.primario!) }),
    ...(hex(tema?.secundario) && { "--color-secundario": tema!.secundario }),
    ...(hex(tema?.acento) && { "--color-acento": tema!.acento, "--sobre-acento": sobre(tema!.acento!) }),
    ...(hex(tema?.fondo) && { "--fondo": tema!.fondo }),
    ...(hex(tema?.texto) && { "--texto": tema!.texto }),
  } as CSSProperties;
  return <div style={estilo} className={className}>{children}</div>;
}

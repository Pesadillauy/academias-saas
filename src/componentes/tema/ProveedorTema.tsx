import type { CSSProperties, ReactNode } from "react";

export interface Tema { primario?: string; secundario?: string; acento?: string; fondo?: string; texto?: string }

const hex = (v?: string) => (v && /^#[0-9a-fA-F]{6}$/.test(v) ? v : undefined);

/** Aplica el tema de una academia como variables CSS (nada hardcodeado por rubro). */
export function ProveedorTema({ tema, children, className }: { tema?: Tema | null; children: ReactNode; className?: string }) {
  const estilo = {
    ...(hex(tema?.primario) && { "--color-primario": tema!.primario }),
    ...(hex(tema?.secundario) && { "--color-secundario": tema!.secundario }),
    ...(hex(tema?.acento) && { "--color-acento": tema!.acento }),
    ...(hex(tema?.fondo) && { "--fondo": tema!.fondo }),
    ...(hex(tema?.texto) && { "--texto": tema!.texto }),
  } as CSSProperties;
  return <div style={estilo} className={className}>{children}</div>;
}

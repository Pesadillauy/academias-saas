"use client";
import { useState } from "react";

export function CopiarTexto({ texto }: { texto: string }) {
  const [estado, setEstado] = useState("Copiar texto");
  return <button type="button" className="boton-2" onClick={() => navigator.clipboard.writeText(texto).then(() => setEstado("Copiado"), () => setEstado("No se pudo copiar"))}>{estado}</button>;
}

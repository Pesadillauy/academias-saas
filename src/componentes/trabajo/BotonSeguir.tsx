"use client";
import { useState } from "react";
import { seguir } from "@/acciones/interactuar";
import { recordarSeguido, sigueA } from "./memoria";

export function BotonSeguir({ destino, sigo: inicial }: { destino: string; sigo: boolean }) {
  const [sigo, setSigo] = useState(sigueA(destino) ?? inicial);
  const poner = (si: boolean) => { setSigo(si); recordarSeguido(destino, si); };
  return (
    <button type="button" className="boton-seguir" aria-pressed={sigo} onClick={async () => {
      poner(!sigo);
      const r = await seguir(destino, !sigo).catch(() => ({ error: "Sin conexión" }));
      if (r.error) poner(sigo);
    }}>{sigo ? "Siguiendo" : "Seguir"}</button>
  );
}

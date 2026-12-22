"use client";
import Link from "@/componentes/ui/Enlace";
import { useEffect, useState } from "react";
import type { FaseVivo } from "@/dominio/vivo/fase";
import { conBase } from "@/lib/rutas";

/** Salidas de la pantalla de vivo terminado. Mientras el replay se prepara, consulta cada vez más espaciado. */
export function SalidasVivo({ sesion, curso, fase: inicial }: { sesion: string; curso: string; fase?: FaseVivo }) {
  const [fase, setFase] = useState(inicial);
  const esperando = fase === undefined || fase === "procesando" || fase === "en_vivo";
  useEffect(() => {
    if (!esperando) return;
    let espera = inicial ? 10_000 : 0, activo = true;
    let reloj: ReturnType<typeof setTimeout>;
    const consultar = async () => {
      const r = await fetch(conBase("/api/vivo/estado?sesion=" + sesion)).then((x) => (x.ok ? x.json() : null)).catch(() => null);
      if (!activo) return;
      if (r?.fase) setFase(r.fase);
      espera = Math.min(Math.max(espera, 5000) * 1.5, 120_000);
      reloj = setTimeout(consultar, espera);
    };
    reloj = setTimeout(consultar, espera);
    return () => { activo = false; clearTimeout(reloj); };
  }, [sesion, inicial, esperando]);

  return (
    <>
      <p className="aviso" role="status">
        {fase === "procesando" && "Estamos preparando el replay. Podés salir: va a quedar en el curso."}
        {fase === "replay" && "El replay ya está listo."}
        {fase === "sin_replay" && "Esta clase no tiene replay."}
      </p>
      <nav>
        {fase === "replay" && <Link className="pri" href={`/aula/${curso}/vivo/${sesion}/replay`}>Ver replay</Link>}
        <Link className={fase === "replay" ? "sec" : "pri"} href={"/aula/" + curso}>Volver al curso</Link>
        <Link className="sec" href="/">Volver al inicio</Link>
      </nav>
    </>
  );
}

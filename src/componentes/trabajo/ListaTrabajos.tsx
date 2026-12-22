"use client";
import { useEffect, useRef, useState } from "react";
import { masTrabajos } from "@/acciones/muro";
import type { FiltroMuro, PaginaMuro } from "@/servicios/muro";
import { TarjetaTrabajo, type Yo } from "./TarjetaTrabajo";

/** Muro sin páginas: al acercarse al final trae los siguientes. */
export function ListaTrabajos({ inicio, filtro, pagina, yo, abiertos }: { inicio: PaginaMuro; filtro: FiltroMuro; pagina: number; yo: Yo; abiertos?: boolean }) {
  const [sumados, setSumados] = useState<PaginaMuro["trabajos"]>([]);
  const [siguiente, setSiguiente] = useState(pagina + 1);
  const [hayMas, setHayMas] = useState(inicio.hayMas);
  const [estado, setEstado] = useState<"" | "cargando" | "error">("");
  const [borrados, setBorrados] = useState<string[]>([]);
  const final = useRef<HTMLDivElement>(null);
  const vistos = new Set<string>(borrados);
  // Si alguien publica mientras se baja, un trabajo puede repetirse en la página siguiente.
  const lista = [...inicio.trabajos, ...sumados].filter((t) => !vistos.has(t.id) && vistos.add(t.id));

  async function traer() {
    setEstado("cargando");
    try {
      const r = await masTrabajos(filtro, siguiente);
      if (r.error) return setEstado("error");
      setSumados((x) => [...x, ...r.trabajos]);
      setSiguiente((n) => n + 1);
      setHayMas(r.hayMas);
      setEstado("");
    } catch {
      setEstado("error");
    }
  }
  useEffect(() => {
    const el = final.current;
    if (!el || !hayMas || estado) return;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) void traer(); }, { rootMargin: "900px" });
    o.observe(el);
    return () => o.disconnect();
  });
  return (
    <>
      {lista.map((t, i) => <TarjetaTrabajo key={t.id} t={t} yo={yo} prioridad={i === 0} abierto={abiertos} alBorrar={() => setBorrados((x) => [...x, t.id])} />)}
      <div ref={final} className="muro-fin">
        {estado === "error" ? <button type="button" className="boton-2" onClick={() => void traer()}>No pudimos traer más. Reintentar</button>
          : hayMas ? <span role="status">Cargando más trabajos…</span>
            : !abiertos && lista.length > 5 && <p>Ya viste todo por ahora.</p>}
      </div>
    </>
  );
}

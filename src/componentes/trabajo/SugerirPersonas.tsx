"use client";
import { useEffect, useState } from "react";
import { buscarPersonas, type PersonaHallada } from "@/acciones/interactuar";
import { Avatar } from "@/componentes/ui/Avatar";
import { completarMencion, mencionEnCurso } from "@/dominio/menciones";

/** En el celular la lista puede quedar tapada por la barra de abajo. */
const mostrar = (el: HTMLUListElement | null) => el?.scrollIntoView({ block: "nearest" });

/** Personas para completar la @mención que se está escribiendo. */
export function SugerirPersonas({ texto, elegir }: { texto: string; elegir: (texto: string) => void }) {
  const q = mencionEnCurso(texto);
  const [hallazgo, setHallazgo] = useState<{ q: string; personas: PersonaHallada[] }>({ q: "", personas: [] });
  useEffect(() => {
    if (!q) return;
    let vigente = true;
    const t = setTimeout(() => buscarPersonas(q).then((personas) => { if (vigente) setHallazgo({ q, personas }); }).catch(() => {}), 220);
    return () => { vigente = false; clearTimeout(t); };
  }, [q]);
  if (!q || !hallazgo.personas.length || !q.startsWith(hallazgo.q)) return null;
  return (
    <ul ref={mostrar} className="sugeridas" aria-label="Personas para mencionar">
      {hallazgo.personas.map((p) => (
        <li key={p.id}><button type="button" onClick={() => elegir(completarMencion(texto, p.usuario!))}><Avatar nombre={p.nombre} foto={p.avatar_url} t={30} /><span><strong>{p.usuario}</strong><small>{p.nombre}</small></span></button></li>
      ))}
    </ul>
  );
}

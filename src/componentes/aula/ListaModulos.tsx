"use client";
import Link from "@/componentes/ui/Enlace";
import { useParams } from "next/navigation";
import type { FilaEstado } from "@/lib/aula";

const ICONO = { completado: "M5 12.5l4.5 4.5L19 7.5", disponible: "M9 6.5v11l8.5-5.5z", bloqueado: "M6.5 11h11v8h-11z M8.5 11V8a3.5 3.5 0 0 1 7 0v3", vista_previa: "M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z M12 14.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z" } as const;
const NOMBRE = { completado: "Completado", disponible: "Disponible", bloqueado: "Bloqueado", vista_previa: "Vista previa" } as const;

export function ListaModulos({ cursoId, modulos, estados }: {
  cursoId: string; modulos: { id: string; orden: number; titulo: string }[]; estados: Map<string, FilaEstado>;
}) {
  const actual = useParams<{ modulo?: string }>().modulo;
  const total = modulos.length;
  const hechos = modulos.filter((m) => estados.get(m.id)?.estado === "completado").length;
  return (
    <nav className="space-y-3">
      <div>
        <div className="flex justify-between text-xs text-suave"><span>Tu avance</span><span>{hechos}/{total}</span></div>
        <div className="mt-1 h-2 rounded-full bg-stone-200"><div className="h-2 rounded-full bg-acento transition-all" style={{ width: `${total ? (hechos / total) * 100 : 0}%` }} /></div>
      </div>
      <ol className="space-y-1">
        {modulos.map((m) => {
          const e = estados.get(m.id);
          const estado = e?.estado ?? "bloqueado";
          const bloqueado = estado === "bloqueado";
          const contenido = (
            <span className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${m.id === actual ? "bg-primario text-sobre-primario" : bloqueado ? "text-suave" : "hover:bg-stone-100"}`}>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs ${estado === "completado" ? "bg-acento text-sobre-acento" : m.id === actual ? "bg-white/20" : "bg-stone-200"}`}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={NOMBRE[estado]}><path d={ICONO[estado]} /></svg></span>
              <span className="flex-1 leading-tight">{m.orden}. {m.titulo}</span>
              {e && e.requisitos_total > 0 && estado !== "completado" && <span className="text-xs opacity-70">{e.requisitos_cumplidos}/{e.requisitos_total}</span>}
            </span>
          );
          return <li key={m.id}>{bloqueado ? <span title="Completá el módulo anterior para desbloquearlo">{contenido}</span> : <Link href={`/aula/${cursoId}/${m.id}`}>{contenido}</Link>}</li>;
        })}
      </ol>
    </nav>
  );
}

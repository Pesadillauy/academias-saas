"use client";
import { Input } from "@/componentes/ui/basicos";
import type { PreguntaQuiz } from "@/dominio/armador";

/** Edita las preguntas propuestas. El círculo marcado es la respuesta correcta. */
export function Preguntas({ id, valor, cambiar }: { id: string; valor: PreguntaQuiz[]; cambiar: (p: PreguntaQuiz[]) => void }) {
  const poner = (i: number, p: Partial<PreguntaQuiz>) => cambiar(valor.map((x, j) => (j === i ? { ...x, ...p } : x)));
  if (!valor.length) return <p className="text-sm text-suave">Esta clase no tiene preguntas. Se proponen solas con tres pasos o más, o con dos pasos y un error común.</p>;
  return (
    <div className="space-y-4">
      {valor.map((p, i) => (
        <fieldset key={i} className="space-y-2 rounded-lg border border-borde p-3">
          <legend className="sr-only">Pregunta {i + 1}</legend>
          <Input value={p.enunciado} maxLength={500} aria-label={`Pregunta ${i + 1}`} onChange={(e) => poner(i, { enunciado: e.target.value })} className="font-medium" />
          {p.opciones.map((o, j) => (
            <div key={j} className="flex items-center gap-2">
              <input type="radio" name={`${id}-${i}`} checked={p.correcta === j} onChange={() => poner(i, { correcta: j })} aria-label={`La respuesta ${j + 1} es la correcta`} className="size-5 shrink-0 accent-[var(--electrico)]" />
              <Input value={o} maxLength={200} aria-label={`Respuesta ${j + 1}`} onChange={(e) => poner(i, { opciones: p.opciones.map((x, k) => (k === j ? e.target.value : x)) })} />
            </div>
          ))}
          <button type="button" className="min-h-11 text-sm text-red-700 hover:underline" onClick={() => cambiar(valor.filter((_, j) => j !== i))}>Quitar pregunta</button>
        </fieldset>
      ))}
    </div>
  );
}

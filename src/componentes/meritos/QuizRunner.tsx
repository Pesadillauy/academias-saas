"use client";
import { useState, useTransition } from "react";
import { rendirQuiz, type ResultadoQuiz } from "@/acciones/aula";
import { Boton, MensajeError } from "@/componentes/ui/basicos";

export interface PreguntaQuiz { id: string; enunciado: string; tipo: "unica" | "multiple" | "vf"; opciones: { id: string; texto: string }[]; imagen_url: string | null }

export function QuizRunner({ requisitoId, preguntas, ruta, puntajeMinimo }: { requisitoId: string; preguntas: PreguntaQuiz[]; ruta: string; puntajeMinimo: number }) {
  const [resp, setResp] = useState<Record<string, string[]>>({});
  const [resultado, setResultado] = useState<ResultadoQuiz | null>(null);
  const [cargando, iniciar] = useTransition();
  const completas = preguntas.every((p) => (resp[p.id]?.length ?? 0) > 0);

  const marcar = (p: PreguntaQuiz, op: string) =>
    setResp((r) => ({ ...r, [p.id]: p.tipo === "multiple" ? (r[p.id]?.includes(op) ? r[p.id].filter((x) => x !== op) : [...(r[p.id] ?? []), op]) : [op] }));

  return (
    <div className="space-y-5">
      <p className="text-xs text-suave">Necesitás {puntajeMinimo}% para aprobar.</p>
      {preguntas.map((p, i) => (
        <fieldset key={p.id} className="space-y-2">
          <legend className="font-medium">{i + 1}. {p.enunciado} {p.tipo === "multiple" && <span className="text-xs text-suave">(varias correctas)</span>}</legend>
          {p.imagen_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.imagen_url} alt="" className="max-h-56 rounded-lg" />
          )}
          {p.opciones.map((o) => (
            <label key={o.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm ${resp[p.id]?.includes(o.id) ? "border-primario bg-primario/5" : "border-borde"}`}>
              <input type={p.tipo === "multiple" ? "checkbox" : "radio"} name={p.id} checked={resp[p.id]?.includes(o.id) ?? false} onChange={() => marcar(p, o.id)} />
              {o.texto}
            </label>
          ))}
        </fieldset>
      ))}
      {resultado && !resultado.ok && <MensajeError mensaje={resultado.error} />}
      {resultado?.ok && (
        <p className={`rounded-lg px-3 py-2 text-sm ${resultado.aprobado ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          {resultado.aprobado ? `¡Aprobado con ${resultado.puntaje}%!` : `Sacaste ${resultado.puntaje}%. ${resultado.intentosRestantes === null ? "Podés volver a intentarlo." : resultado.intentosRestantes > 0 ? `Te quedan ${resultado.intentosRestantes} intento(s).` : "No te quedan intentos: escribile a tu docente."}`}
        </p>
      )}
      {!(resultado?.ok && resultado.aprobado) && (
        <Boton disabled={!completas || cargando} onClick={() => iniciar(async () => setResultado(await rendirQuiz(requisitoId, resp, ruta)))}>
          {cargando ? "Corrigiendo…" : "Enviar respuestas"}
        </Boton>
      )}
    </div>
  );
}

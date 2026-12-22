"use client";
import { useState } from "react";
import { porDia } from "@/dominio/mentoria";
import { useZona } from "./Hora";

const rotulo = (dia: string, opciones: Intl.DateTimeFormatOptions) => new Date(dia + "T12:00:00Z").toLocaleDateString("es-UY", { ...opciones, timeZone: "UTC" }).replace(".", "");

/** Días con lugar y, del día elegido, las horas. Viaja en el campo `inicio` del formulario. */
export function ElegirHorario({ inicios }: { inicios: string[] }) {
  const zona = useZona();
  const dias = porDia(inicios, zona);
  const [elegido, elegir] = useState("");
  const dia = dias.find((d) => d.dia === elegido) ?? dias[0];
  if (!dia) return <p className="rounded-xl border border-borde p-4 text-sm text-suave">No quedan horarios libres por ahora. Probá más adelante.</p>;
  return (
    <div className="mentoria-horarios">
      <div role="group" aria-label="Día" className="dias">
        {dias.map((d) => (
          <button key={d.dia} type="button" aria-pressed={d.dia === dia.dia} onClick={() => elegir(d.dia)}>
            <span>{rotulo(d.dia, { weekday: "short" })}</span><b>{rotulo(d.dia, { day: "numeric" })}</b><span>{rotulo(d.dia, { month: "short" })}</span>
          </button>
        ))}
      </div>
      <fieldset key={dia.dia}>
        <legend>Hora</legend>
        {dia.inicios.map((i) => (
          <label key={i}><input type="radio" name="inicio" value={i} required /><span>{new Date(i).toLocaleTimeString("es-UY", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: zona })}</span></label>
        ))}
      </fieldset>
      <p>Horas de {zona.split("/").at(-1)!.replaceAll("_", " ")}, según tu dispositivo.</p>
    </div>
  );
}

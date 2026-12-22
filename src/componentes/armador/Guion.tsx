"use client";
import { useRef, useState } from "react";
import { Boton } from "@/componentes/ui/basicos";
import { PLANOS, type Toma } from "@/dominio/armador";

/** Guion por tomas, con un modo de letra grande para leer mientras se graba. */
export function Guion({ tomas }: { tomas: Toma[] }) {
  const dialogo = useRef<HTMLDialogElement>(null), [i, setI] = useState(0), t = tomas[i] ?? tomas[0];
  return (
    <div className="space-y-3">
      <ol className="space-y-3">
        {tomas.map((x, n) => (
          <li key={n} className="rounded-lg border border-borde p-3 text-sm">
            <p className="font-medium">Toma {n + 1} · {PLANOS[x.plano]}</p>
            <p className="mt-1 text-suave">{x.mostrar}</p>
            <p className="mt-2">{x.decir}</p>
          </li>
        ))}
      </ol>
      <Boton type="button" variante="secundario" className="min-h-11" onClick={() => { setI(0); dialogo.current?.showModal(); }}>Leer en grande mientras grabo</Boton>
      <dialog ref={dialogo} aria-label="Guion en letra grande" className="m-0 h-dvh max-h-none w-screen max-w-none bg-[#0b0c0e] text-[#f4f5f7]">
        <div className="flex h-full flex-col gap-4 p-5 sm:p-10">
          <div className="flex items-center justify-between gap-3 text-sm text-suave">
            <span>Toma {i + 1} de {tomas.length} · {PLANOS[t.plano]}</span>
            <button type="button" className="min-h-11 px-2 underline" onClick={() => dialogo.current?.close()}>Cerrar</button>
          </div>
          <p className="text-lg text-electrico">{t.mostrar}</p>
          <p className="flex-1 overflow-y-auto text-[clamp(1.6rem,5vw,3.2rem)] font-semibold leading-snug">{t.decir}</p>
          <div className="grid grid-cols-2 gap-3">
            <Boton type="button" variante="secundario" className="min-h-14 text-base" disabled={i === 0} onClick={() => setI(i - 1)}>Anterior</Boton>
            {i < tomas.length - 1
              ? <Boton type="button" className="min-h-14 text-base" onClick={() => setI(i + 1)}>Siguiente</Boton>
              : <Boton type="button" className="min-h-14 text-base" onClick={() => dialogo.current?.close()}>Terminar</Boton>}
          </div>
        </div>
      </dialog>
    </div>
  );
}

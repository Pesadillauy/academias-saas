"use client";
import { useEffect, useState } from "react";
import { conBase } from "@/lib/rutas";
import { IconoCamara, IconoCandado, IconoChat, IconoCheck, IconoMano, IconoMic, IconoPlay, IconoVideo } from "./Iconos";
import { InsigniaLima, PuntoVivo } from "./Insignias";

const dos = (n: number) => String(n).padStart(2, "0");

/** Reloj del vivo: arranca en 42:18 y avanza, para que el mockup se sienta en curso. */
function Reloj() {
  const [s, setS] = useState(42 * 60 + 18);
  useEffect(() => {
    const id = setInterval(() => setS((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return <span data-reloj={s} className="tabular-nums">{dos(Math.floor(s / 3600))}:{dos(Math.floor((s % 3600) / 60))}:{dos(s % 60)}</span>;
}

const PARTICIPANTES = [
  { img: "/landing/vivo/alumna-1.jpg", nombre: "Valentina" },
  { img: "/landing/vivo/alumna-2.jpg", nombre: "Camila" },
  { img: "/landing/vivo/alumno-3.jpg", nombre: "Mateo" },
];

const MODULOS = [
  { titulo: "Herramientas y seguridad", estado: "hecho", dur: "07:40" },
  { titulo: "Degradado bajo", estado: "hecho", dur: "12:05" },
  { titulo: "Degradado medio", estado: "actual", dur: "11:30" },
  { titulo: "Entrega: fade completo en modelo", estado: "bloqueado", dur: "Práctica" },
] as const;

function MockupVivo() {
  return (
    <figure className="overflow-hidden rounded-[1.5rem] border border-borde bg-tinta shadow-flotante">
      <div className="relative aspect-[16/11] overflow-hidden sm:aspect-[16/10]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={conBase("/landing/vivo/principal.jpg")} alt="Docente corrigiendo un degradado en vivo" className="anim-camara absolute inset-0 h-full w-full object-cover" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(11_13_18/0.45),transparent_30%,transparent_60%,rgb(11_13_18/0.7))]" />

        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2 sm:inset-x-4 sm:top-4">
          <div className="flex items-center gap-2">
            <InsigniaLima><PuntoVivo />EN VIVO</InsigniaLima>
            <span className="rounded-full bg-black/40 px-2 py-0.5 text-xs font-medium text-white backdrop-blur"><Reloj /></span>
          </div>
          <span className="rounded-full bg-black/40 px-2.5 py-0.5 text-xs font-medium tabular-nums text-white backdrop-blur">24 conectados</span>
        </div>

        {/* Chat flotante */}
        <div className="absolute right-3 top-14 hidden w-56 space-y-2 sm:block sm:right-4">
          <p className="rounded-2xl rounded-tr-md bg-white/90 px-3 py-2 text-xs text-texto shadow-sm backdrop-blur"><b className="font-semibold">Camila:</b> ¿Cuánto bajo la guarda en la nuca?</p>
          <p className="rounded-2xl rounded-tr-md bg-electrico px-3 py-2 text-xs text-white shadow-sm"><b className="font-semibold">Docente:</b> Del 2 al 1 y medio, te muestro el ángulo.</p>
        </div>

        <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-3 sm:inset-x-4 sm:bottom-4">
          <div>
            <p className="font-display text-base font-bold text-white sm:text-lg">Mentoría: corrección de fades</p>
            <p className="flex items-center gap-1.5 text-xs text-white/75">
              <span className="anim-eq flex h-3 items-end gap-[2px]"><span className="h-3 w-[3px] rounded-full bg-lima" /><span className="h-3 w-[3px] rounded-full bg-lima" /><span className="h-3 w-[3px] rounded-full bg-lima" /></span>
              Fade Lab · hablando
            </p>
          </div>
          <div className="flex -space-x-2">
            {PARTICIPANTES.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.nombre} src={conBase(p.img)} alt={p.nombre} className="h-9 w-9 rounded-full border-2 border-tinta object-cover sm:h-11 sm:w-11" />
            ))}
            <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-tinta bg-white text-[11px] font-bold tabular-nums text-tinta sm:h-11 sm:w-11">+21</span>
          </div>
        </div>
      </div>
      <figcaption className="flex items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <div className="flex gap-2">
          {[IconoMic, IconoVideo, IconoMano, IconoChat].map((I, i) => (
            <span key={i} className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"><I width={18} height={18} /></span>
          ))}
        </div>
        <span className="text-xs text-white/60">Videollamada dentro del curso</span>
      </figcaption>
    </figure>
  );
}

function MockupClase() {
  return (
    <figure className="flex flex-col overflow-hidden rounded-[1.5rem] border border-borde bg-white shadow-flotante">
      <div className="group relative aspect-video overflow-hidden bg-tinta">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={conBase("/landing/vivo/clase.jpg")} alt="Clase grabada de degradado medio" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(11_13_18/0.7),transparent_55%)]" />
        <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-electrico shadow-lg transition group-hover:scale-110">
          <IconoPlay width={30} height={30} />
        </span>
        <div className="absolute inset-x-3 bottom-3">
          <div className="flex justify-between text-[11px] font-medium tabular-nums text-white/85"><span>08:24</span><span>11:30</span></div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/25"><div className="h-full w-[73%] rounded-full bg-white" /></div>
        </div>
      </div>
      <figcaption className="flex-1 p-4">
        <p className="text-xs font-medium text-suave">Fade desde cero · Módulo 3 de 8</p>
        <ol className="mt-3 space-y-1.5">
          {MODULOS.map((m) => (
            <li key={m.titulo} className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm ${m.estado === "actual" ? "bg-electrico/[0.08] font-semibold text-texto" : m.estado === "bloqueado" ? "text-suave" : "text-texto"}`}>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${m.estado === "hecho" ? "bg-electrico text-white" : m.estado === "actual" ? "border-2 border-electrico text-electrico" : "bg-fondo text-suave"}`}>
                {m.estado === "hecho" ? <IconoCheck width={13} height={13} /> : m.estado === "actual" ? <IconoPlay width={13} height={13} /> : <IconoCandado width={12} height={12} />}
              </span>
              <span className="flex-1 truncate">{m.titulo}</span>
              <span className="flex items-center gap-1 text-xs tabular-nums text-suave">{m.estado === "bloqueado" && <IconoCamara width={13} height={13} />}{m.dur}</span>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}

export function PorDentro() {
  return (
    <section id="por-dentro" className="mx-auto max-w-6xl px-4 py-20">
      <div className="max-w-2xl">
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-texto sm:text-4xl">Clases grabadas y vivos, en el mismo curso</h2>
        <p className="mt-3 text-suave">Mirás la técnica cuando quieras y la corregís en vivo con tu docente. Sin links sueltos ni apps aparte.</p>
      </div>
      <div className="mt-10 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <MockupVivo />
        <MockupClase />
      </div>
    </section>
  );
}

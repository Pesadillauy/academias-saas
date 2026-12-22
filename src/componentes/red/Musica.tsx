"use client";
import { useEffect, useRef, useState } from "react";
import { Icono } from "@/componentes/ui/Icono";
import { buscarPista, pistas } from "@/lib/pistas";
import { conBase } from "@/lib/rutas";

const limpio = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const generos = [...new Set(pistas.map((p) => p.genero))];

// Una sola pista a la vez en toda la página.
let sonando: HTMLAudioElement | null = null;

/** Reproductor mínimo: devuelve qué archivo suena y cómo alternarlo. */
export function useSonido() {
  const [actual, setActual] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => audio.current?.pause(), []);
  const parar = () => audio.current?.pause();
  const tocar = (archivo: string) => {
    if (actual === archivo) return parar();
    sonando?.pause();
    const a = new Audio(conBase("/laboratorio/" + archivo));
    a.loop = true;
    a.onpause = () => setActual((x) => (x === archivo ? "" : x));
    audio.current = sonando = a;
    setActual(archivo);
    a.play().catch(() => setActual(""));
  };
  return { actual, tocar, parar };
}

export function SelectorMusica({ valor, elegir }: { valor: string; elegir: (archivo: string) => void }) {
  const [q, buscar] = useState("");
  const [genero, filtrar] = useState("");
  const { actual, tocar, parar } = useSonido();
  const lista = pistas.filter((p) => (!genero || p.genero === genero) && limpio(`${p.titulo} ${p.genero} ${p.bpm}`).includes(limpio(q)));
  return (
    <div className="musica">
      <input type="search" value={q} onChange={(e) => buscar(e.target.value)} placeholder="Buscar por nombre o estilo" aria-label="Buscar música" />
      <div className="fichas">
        {["", ...generos].map((g) => <button key={g} type="button" aria-pressed={genero === g} onClick={() => filtrar(g)}>{g || "Todas"}</button>)}
      </div>
      <ul>
        {lista.map((p) => (
          <li key={p.archivo} data-elegida={valor === p.archivo || undefined}>
            <button type="button" className="oir" onClick={() => tocar(p.archivo)} aria-label={(actual === p.archivo ? "Pausar " : "Escuchar ") + p.titulo}><Icono n={actual === p.archivo ? "pausa" : "play"} t={16} lleno /></button>
            <span><strong>{p.titulo}</strong><small>{p.genero} · {p.bpm} BPM</small></span>
            <button type="button" className="usar" onClick={() => { parar(); elegir(valor === p.archivo ? "" : p.archivo); }}>{valor === p.archivo ? "Quitar" : "Usar"}</button>
          </li>
        ))}
        {!lista.length && <li>No hay música con ese nombre.</li>}
      </ul>
    </div>
  );
}

/** Etiqueta de la música de un trabajo; al tocarla suena. */
export function BotonPista({ archivo }: { archivo: string }) {
  const { actual, tocar } = useSonido();
  const pista = buscarPista(archivo);
  if (!pista) return null;
  const on = actual === archivo;
  return (
    <button type="button" className="pista" aria-pressed={on} aria-label={`${on ? "Pausar" : "Escuchar"} ${pista.titulo}`} onClick={() => tocar(archivo)}>
      <Icono n={on ? "pausa" : "musica"} t={16} lleno={on} />{pista.titulo}
    </button>
  );
}

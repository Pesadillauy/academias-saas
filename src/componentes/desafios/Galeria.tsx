"use client";
import Link from "@/componentes/ui/Enlace";
import { useState } from "react";
import { votarDesafio } from "@/acciones/desafios";
import { Icono } from "@/componentes/ui/Icono";
import { cuantos, VOTOS_POR_PERSONA } from "@/dominio/desafios";

/** `puesto`: solo los tres primeros, cuando ya terminó. */
export interface Presentado { trabajo: string; autor: string; nombre: string; texto: string; foto: string | null; votos: number | null; puesto: number | null; votado: boolean }

/** Trabajos presentados. El voto se ve al instante y se deshace si la base lo rechaza. */
export function Galeria({ lista, yo, votando, usados }: { lista: Presentado[]; yo: string; votando: boolean; usados: number }) {
  const [votados, setVotados] = useState(() => new Set(lista.filter((t) => t.votado).map((t) => t.trabajo)));
  const [quedan, setQuedan] = useState(VOTOS_POR_PERSONA - usados);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");

  async function votar(trabajo: string) {
    const si = !votados.has(trabajo);
    if (si && quedan < 1) return setAviso(`Ya usaste tus ${VOTOS_POR_PERSONA} votos. Sacá uno para votar este trabajo.`);
    const poner = (x: boolean) => setVotados((v) => { const n = new Set(v); if (x) n.add(trabajo); else n.delete(trabajo); return n; });
    setAviso("");
    setEnviando(true);
    poner(si);
    const r = await votarDesafio(trabajo, si).catch(() => ({ error: "Sin conexión. Probá de nuevo." }));
    if (r.error !== undefined) { poner(!si); setAviso(r.error); } else setQuedan(r.quedan);
    setEnviando(false);
  }
  return (
    <>
      {votando && <p className="votos-quedan" role="status">{aviso || (quedan ? `Te ${quedan === 1 ? "queda" : "quedan"} ${cuantos(quedan, "voto", "votos")}` : "Ya usaste tus votos. Podés cambiarlos hasta que cierre.")}</p>}
      <ul className="presentados">
        {lista.map((t) => (
          <li key={t.trabajo} data-puesto={t.puesto ?? undefined}>
            <Link href={"/trabajo/" + t.trabajo} className="presentado-foto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {t.foto ? <img src={t.foto} alt={t.texto} loading="lazy" /> : <span>{t.texto}</span>}
            </Link>
            <div>
              <Link href={"/perfil/" + t.autor}><strong>{t.nombre}</strong></Link>
              {t.puesto !== null ? <small>{t.puesto}.º puesto, {cuantos(t.votos ?? 0, "voto", "votos")}</small>
                : votando && (t.autor === yo ? <small>Es tu trabajo</small>
                  : <button type="button" aria-pressed={votados.has(t.trabajo)} aria-label={`${votados.has(t.trabajo) ? "Quitar el voto a" : "Votar a"} ${t.nombre}`} disabled={enviando} onClick={() => votar(t.trabajo)}>{votados.has(t.trabajo) && <Icono n="listo" t={16} />}{votados.has(t.trabajo) ? "Votado" : "Votar"}</button>)}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

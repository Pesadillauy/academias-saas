/* eslint-disable @next/next/no-img-element -- URLs firmadas que vencen */
"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { moderarMedio } from "@/acciones/social";
import { relacion } from "@/acciones/red";
import { Avatar } from "@/componentes/ui/Avatar";
import { Icono } from "@/componentes/ui/Icono";
import type { Pista } from "@/lib/pistas";
import { conBase } from "@/lib/rutas";

export interface Historia {
  id: string; url: string; video: boolean; titulo: string; tipo: "historia" | "toma"; revision: boolean; hace: string;
  musica: Pista | null; lugar: string | null; enlace: string | null; etiqueta: string | null;
  autor: string; nombre: string; foto: string | null; propia: boolean;
}
const SEGUNDOS = 7;

export function VisorHistorias({ grupos, modo, yo, publicar }: { grupos: Historia[][]; modo: "circulos" | "tomas"; yo: { nombre: string; foto: string | null }; publicar: string }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [pos, setPos] = useState<[number, number] | null>(null);
  const actual = pos && grupos[pos[0]]?.[pos[1]];
  const abrir = (g: number) => { setPos([g, 0]); dialogo.current?.showModal(); };
  const cerrar = () => dialogo.current?.close();
  function mover(paso: 1 | -1) {
    if (!pos) return;
    const [g, i] = pos;
    if (grupos[g]?.[i + paso]) setPos([g, i + paso]);
    else if (grupos[g + paso]) setPos([g + paso, paso === 1 ? 0 : grupos[g + paso].length - 1]);
    else if (paso === 1) cerrar();
  }
  return (
    <>
      {modo === "circulos" ? (
        <nav className="historias" aria-label="Historias">
          <div className="propia">
            {grupos[0]?.[0].propia
              ? <button type="button" onClick={() => abrir(0)}><span className="aro"><Avatar nombre={yo.nombre} foto={yo.foto} t={62} /></span>Tu historia</button>
              : <Link href={publicar} scroll={false}><span className="aro vacio"><Avatar nombre={yo.nombre} foto={yo.foto} t={62} /></span>Tu historia</Link>}
            <Link href={publicar} scroll={false} className="sumar" aria-label="Crear una historia"><Icono n="mas" t={14} /></Link>
          </div>
          {grupos.map((g, i) => !g[0].propia && (
            <button key={g[0].autor} type="button" onClick={() => abrir(i)}><span className="aro"><Avatar nombre={g[0].nombre} foto={g[0].foto} t={62} /></span><span>{g[0].nombre.split(" ")[0]}</span></button>
          ))}
        </nav>
      ) : (
        <nav className="tomas" aria-label="Tomas">
          {grupos.map(([h], i) => (
            <button key={h.id} type="button" onClick={() => abrir(i)}><video src={h.url + "#t=0.1"} preload="metadata" muted playsInline /><span><strong>{h.titulo}</strong>{h.nombre}</span></button>
          ))}
        </nav>
      )}
      <dialog ref={dialogo} className="visor" aria-label="Historia" onClose={() => setPos(null)}
        onKeyDown={(e) => { if (e.key === "ArrowRight") mover(1); if (e.key === "ArrowLeft") mover(-1); }}>
        {actual && <Vista key={actual.id} h={actual} total={grupos[pos[0]].length} i={pos[1]} mover={mover} cerrar={cerrar} />}
      </dialog>
    </>
  );
}

function Vista({ h, total, i, mover, cerrar }: { h: Historia; total: number; i: number; mover: (p: 1 | -1) => void; cerrar: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [menu, setMenu] = useState(false);
  useEffect(() => { audio.current?.play().catch(() => {}); }, []);
  return (
    <article>
      <div className="visor-avance">{Array.from({ length: total }, (_, n) => (
        <i key={n} data-e={n < i ? "visto" : n === i ? "actual" : undefined}>
          {n === i && !h.video && <b style={{ animationDuration: `${SEGUNDOS}s`, animationPlayState: menu ? "paused" : "running" }} onAnimationEnd={() => mover(1)} />}
          {n === i && h.video && <b className="fijo" />}
        </i>
      ))}</div>
      <header>
        <Link href={"/perfil/" + h.autor}><Avatar nombre={h.nombre} foto={h.foto} t={36} /><span><strong>{h.nombre}</strong><small>{h.revision ? "En revisión · solo la ves vos" : `${h.tipo === "toma" ? "Toma" : "Historia"} · ${h.hace}`}</small></span></Link>
        <button type="button" aria-label="Opciones" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icono n="opciones" /></button>
        <button type="button" aria-label="Cerrar" onClick={cerrar}><Icono n="cerrar" /></button>
      </header>
      {menu && (h.propia
        ? <form action={moderarMedio} onSubmit={cerrar} className="visor-menu"><input type="hidden" name="id" value={h.id} /><button name="op" value="borrar">Eliminar</button></form>
        : <form action={relacion} className="visor-menu"><input type="hidden" name="destino" value={h.autor} /><input type="hidden" name="motivo" value={`Revisar ${h.tipo} ${h.id}`} /><button name="accion" value="denunciar">Denunciar</button></form>)}
      {h.video ? <video src={h.url} autoPlay playsInline muted={!!h.musica} onEnded={() => mover(1)} />
        : <img src={h.url} alt={h.titulo} />}
      <button type="button" className="antes" aria-label="Anterior" onClick={() => mover(-1)} />
      <button type="button" className="despues" aria-label="Siguiente" onClick={() => mover(1)} />
      <footer>
        <p>{h.titulo}</p>
        <div>
          {h.musica && <span><Icono n="musica" t={14} />{h.musica.titulo}</span>}
          {h.lugar && <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(h.lugar)} target="_blank" rel="noopener noreferrer"><Icono n="lugar" t={14} />{h.lugar}</a>}
          {h.enlace && <a href={h.enlace} target="_blank" rel="noopener noreferrer"><Icono n="enlace" t={14} />{h.etiqueta || new URL(h.enlace).hostname}</a>}
        </div>
      </footer>
      {h.musica && <audio ref={audio} src={conBase("/laboratorio/" + h.musica.archivo)} loop />}
    </article>
  );
}

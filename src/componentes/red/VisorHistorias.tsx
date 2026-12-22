/* eslint-disable @next/next/no-img-element -- URLs firmadas que vencen */
"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { moderarMedio } from "@/acciones/social";
import { quienesVieron, reaccionar, responderHistoria, verHistoria, type Espectador } from "@/acciones/historias";
import { relacion } from "@/acciones/red";
import { Avatar } from "@/componentes/ui/Avatar";
import { Icono } from "@/componentes/ui/Icono";
import { REACCIONES } from "@/dominio/historias";
import type { Pista } from "@/lib/pistas";
import { conBase } from "@/lib/rutas";

export interface Historia {
  id: string; url: string; video: boolean; titulo: string; tipo: "historia" | "toma"; revision: boolean; hace: string;
  musica: Pista | null; lugar: string | null; enlace: string | null; etiqueta: string | null;
  autor: string; nombre: string; foto: string | null; propia: boolean;
  vista: boolean; reaccion: string | null;
}
const SEGUNDOS = 7;
/** Lo visto y las reacciones de esta visita: al volver atrás, la pantalla trae los datos viejos. */
const vistasAhora = new Set<string>();
const reaccionesAhora = new Map<string, string | null>();

export function VisorHistorias({ grupos, titulos, modo, yo, publicar }: { grupos: Historia[][]; /** Nombre de cada grupo de destacadas. */ titulos?: string[]; modo: "circulos" | "tomas" | "destacadas"; yo: { nombre: string; foto: string | null }; publicar: string }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [pos, setPos] = useState<[number, number] | null>(null);
  const sinVer = (h: Historia) => !h.vista && !vistasAhora.has(h.id);
  const actual = pos && grupos[pos[0]]?.[pos[1]];
  // Como en cualquier red: se retoma en la primera sin ver.
  const abrir = (g: number) => { setPos([g, modo === "circulos" && !grupos[g][0].propia ? Math.max(0, grupos[g].findIndex(sinVer)) : 0]); dialogo.current?.showModal(); };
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
            <button key={g[0].autor} type="button" onClick={() => abrir(i)}><span className={"aro" + (g.some(sinVer) ? "" : " visto")}><Avatar nombre={g[0].nombre} foto={g[0].foto} t={62} /></span><span>{g[0].nombre.split(" ")[0]}</span></button>
          ))}
        </nav>
      ) : modo === "destacadas" ? (
        <nav className="historias destacadas" aria-label="Historias destacadas">
          {grupos.map((g, i) => (
            <button key={titulos![i]} type="button" onClick={() => abrir(i)}><span className="aro visto"><span className="tapa">{g[0].video ? <video src={g[0].url + "#t=0.1"} preload="metadata" muted playsInline /> : <img src={g[0].url} alt="" />}</span></span><span>{titulos![i]}</span></button>
          ))}
          {publicar && <Link href={publicar}><span className="aro visto"><span className="tapa"><Icono n="mas" t={24} /></span></span><span>{grupos.length ? "Editar" : "Destacar"}</span></Link>}
        </nav>
      ) : (
        <nav className="tomas" aria-label="Tomas">
          {grupos.map(([h], i) => (
            <button key={h.id} type="button" onClick={() => abrir(i)}><video src={h.url + "#t=0.1"} preload="metadata" muted playsInline /><span><strong>{h.titulo}</strong>{h.nombre}</span></button>
          ))}
        </nav>
      )}
      <dialog ref={dialogo} className="visor" aria-label="Historia" onClose={() => setPos(null)}
        onKeyDown={(e) => { if (e.target instanceof HTMLInputElement) return; if (e.key === "ArrowRight") mover(1); if (e.key === "ArrowLeft") mover(-1); }}>
        {actual && <Vista key={actual.id} h={actual} total={grupos[pos[0]].length} i={pos[1]} mover={mover} cerrar={cerrar} />}
      </dialog>
    </>
  );
}

function Vista({ h, total, i, mover, cerrar }: { h: Historia; total: number; i: number; mover: (p: 1 | -1) => void; cerrar: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [menu, setMenu] = useState(false);
  const [sostenido, setSostenido] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);
  const [publico, setPublico] = useState(false);
  const [duracion, setDuracion] = useState(h.video ? 0 : SEGUNDOS);
  const pausa = menu || sostenido || escribiendo || publico;
  useEffect(() => {
    audio.current?.play().catch(() => {});
    if (!h.propia && !h.vista && !vistasAhora.has(h.id)) {
      vistasAhora.add(h.id);
      verHistoria(h.id).catch(() => {});
    }
  }, [h]);
  useEffect(() => {
    for (const m of [audio.current, video.current]) {
      if (pausa) m?.pause();
      else m?.play().catch(() => {});
    }
  }, [pausa]);
  const tocar = (paso: 1 | -1) => { if (escribiendo) (document.activeElement as HTMLElement | null)?.blur(); else mover(paso); };
  return (
    <article data-quieta={sostenido || undefined}>
      <div className="visor-avance">{Array.from({ length: total }, (_, n) => (
        <i key={n} data-e={n < i ? "visto" : n === i ? "actual" : undefined}>
          {n === i && duracion > 0 && <b style={{ animationDuration: `${duracion}s`, animationPlayState: pausa ? "paused" : "running" }} onAnimationEnd={() => { if (!h.video) mover(1); }} />}
        </i>
      ))}</div>
      <header>
        <Link href={"/perfil/" + h.autor}><Avatar nombre={h.nombre} foto={h.foto} t={36} /><span><strong>{h.nombre}</strong><small>{h.revision ? "En revisión · solo la ves vos" : `${h.tipo === "toma" ? "Toma" : "Historia"} · ${h.hace}`}</small></span></Link>
        <button type="button" aria-label="Opciones" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icono n="opciones" /></button>
        <button type="button" aria-label="Cerrar" onClick={cerrar}><Icono n="cerrar" /></button>
      </header>
      {menu && (h.propia
        ? <div className="visor-menu">
          {h.tipo === "historia" && !h.revision && <Link href="/perfil/editar/destacadas">Dejar en mi perfil</Link>}
          <form action={moderarMedio} onSubmit={cerrar}><input type="hidden" name="id" value={h.id} /><button name="op" value="borrar">Eliminar</button></form>
        </div>
        : <form action={relacion} className="visor-menu"><input type="hidden" name="destino" value={h.autor} /><input type="hidden" name="motivo" value={`Revisar ${h.tipo} ${h.id}`} /><button name="accion" value="denunciar">Denunciar</button></form>)}
      {h.video ? <video ref={video} src={h.url} autoPlay playsInline muted={!!h.musica} onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d)) setDuracion(d); }} onEnded={() => mover(1)} />
        : <img src={h.url} alt={h.titulo} />}
      <Lado className="antes" nombre="Anterior" sostener={setSostenido} tocar={() => tocar(-1)} />
      <Lado className="despues" nombre="Siguiente" sostener={setSostenido} tocar={() => tocar(1)} />
      <footer>
        <p>{h.titulo}</p>
        <div>
          {h.musica && <span><Icono n="musica" t={14} />{h.musica.titulo}</span>}
          {h.lugar && <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(h.lugar)} target="_blank" rel="noopener noreferrer"><Icono n="lugar" t={14} />{h.lugar}</a>}
          {h.enlace && <a href={h.enlace} target="_blank" rel="noopener noreferrer"><Icono n="enlace" t={14} />{h.etiqueta || new URL(h.enlace).hostname}</a>}
        </div>
        {!h.revision && (h.propia
          ? <button type="button" className="visor-publico" onClick={() => setPublico(true)}>Ver quién la miró</button>
          : <Responder h={h} alEscribir={setEscribiendo} />)}
      </footer>
      {publico && <Publico medio={h.id} cerrar={() => setPublico(false)} />}
      {h.musica && <audio ref={audio} src={conBase("/laboratorio/" + h.musica.archivo)} loop />}
    </article>
  );
}

/** Mantener apretado frena la historia; al soltar sigue, sin pasar a la otra. */
function Lado({ className, nombre, sostener, tocar }: { className: string; nombre: string; sostener: (si: boolean) => void; tocar: () => void }) {
  const apretado = useRef({ timer: 0, largo: false });
  const soltar = () => { clearTimeout(apretado.current.timer); sostener(false); };
  return (
    <button type="button" className={className} aria-label={nombre}
      onPointerDown={() => { apretado.current = { largo: false, timer: window.setTimeout(() => { apretado.current.largo = true; sostener(true); }, 220) }; }}
      onPointerUp={soltar} onPointerCancel={soltar} onPointerLeave={soltar} onContextMenu={(e) => e.preventDefault()}
      onClick={() => { if (apretado.current.largo) apretado.current.largo = false; else tocar(); }} />
  );
}

function Responder({ h, alEscribir }: { h: Historia; alEscribir: (si: boolean) => void }) {
  const [texto, setTexto] = useState("");
  const [mia, setMia] = useState(reaccionesAhora.has(h.id) ? reaccionesAhora.get(h.id)! : h.reaccion);
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  async function reaccion(r: string) {
    const nueva = mia === r ? null : r, antes = mia;
    setMia(nueva);
    setAviso("");
    reaccionesAhora.set(h.id, nueva);
    const x = await reaccionar(h.id, nueva).catch(() => ({ error: "Sin conexión. Probá de nuevo." }));
    if (x.error) { setMia(antes); reaccionesAhora.set(h.id, antes); setAviso(x.error); }
  }
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim() || enviando) return;
    setEnviando(true);
    const r: { ok?: string; error?: string } = await responderHistoria(h.id, h.autor, texto).catch(() => ({ error: "Sin conexión. Probá de nuevo." }));
    setEnviando(false);
    setAviso(r.ok ?? r.error ?? "");
    if (r.ok) setTexto("");
  }
  return (
    <div className="visor-responder">
      {aviso && <p role="status">{aviso}</p>}
      <div role="group" aria-label="Reaccionar">{REACCIONES.map((r) => <button key={r} type="button" aria-pressed={mia === r} aria-label={"Reaccionar con " + r} onClick={() => reaccion(r)}>{r}</button>)}</div>
      <form onSubmit={enviar}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} onFocus={() => alEscribir(true)} onBlur={() => alEscribir(false)} maxLength={500} placeholder={`Responder a ${h.nombre.split(" ")[0]}`} aria-label="Respuesta" autoComplete="off" />
        {texto.trim() && <button disabled={enviando} aria-label="Enviar" onPointerDown={(e) => e.preventDefault()}><Icono n="enviar" t={20} /></button>}
      </form>
    </div>
  );
}

function Publico({ medio, cerrar }: { medio: string; cerrar: () => void }) {
  const hoja = useRef<HTMLDialogElement>(null);
  const [gente, setGente] = useState<Espectador[] | null>(null);
  useEffect(() => {
    hoja.current?.showModal();
    quienesVieron(medio).then(setGente).catch(() => setGente([]));
  }, [medio]);
  return (
    <dialog ref={hoja} className="hoja" aria-label="Quién la miró" onClose={(e) => { e.stopPropagation(); cerrar(); }} onClick={(e) => { if (e.target === hoja.current) hoja.current?.close(); }}>
      <header><h2>{gente?.length ? (gente.length === 1 ? "La miró 1 persona" : `La miraron ${gente.length} personas`) : "Quién la miró"}</h2><button type="button" aria-label="Cerrar" onClick={() => hoja.current?.close()}><Icono n="cerrar" /></button></header>
      {!gente ? <p role="status">Buscando…</p> : !gente.length ? <p>Todavía no la miró nadie.</p>
        : <ul>{gente.map((g) => <li key={g.id}><Avatar nombre={g.nombre} foto={g.foto} t={42} /><Link href={"/perfil/" + g.id}><strong>{g.nombre}</strong></Link>{g.reaccion && <em>{g.reaccion}</em>}</li>)}</ul>}
    </dialog>
  );
}

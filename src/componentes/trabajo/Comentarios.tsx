"use client";
import Link from "@/componentes/ui/Enlace";
import { useState, type RefObject } from "react";
import { borrarComentario, comentar } from "@/acciones/interactuar";
import { Denunciar } from "@/componentes/cuidado/Denunciar";
import { Avatar } from "@/componentes/ui/Avatar";
import { recordado, recordar } from "./memoria";
import { SugerirPersonas } from "./SugerirPersonas";
import type { DatosComentario, Yo } from "./TarjetaTrabajo";
import { TextoRico } from "./TextoRico";

/** Comentarios con un nivel de respuestas. En el muro se ven los dos últimos; el resto se abre. */
export function Comentarios({ trabajo, moderar, iniciales, yo, campo, abierto = false }: { trabajo: string; moderar: boolean; iniciales: DatosComentario[]; yo: Yo; campo: RefObject<HTMLInputElement | null>; abierto?: boolean }) {
  const previo = recordado(trabajo);
  const [nuevos, setNuevos] = useState(previo.comentarios ?? []);
  const [quitados, setQuitados] = useState(previo.sinComentarios ?? []);
  const [todos, setTodos] = useState(abierto);
  const [texto, setTexto] = useState("");
  const [respondo, setRespondo] = useState<DatosComentario | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");

  const vistos = new Set<string>(quitados);
  const lista = [...iniciales, ...nuevos].filter((c) => !vistos.has(c.id) && !(c.padre && quitados.includes(c.padre)) && vistos.add(c.id));
  const hilos = lista.filter((c) => !c.padre);
  const visibles = todos ? hilos : hilos.slice(-2);
  const ocultos = lista.length - visibles.length;

  function responder(c: DatosComentario) {
    setRespondo(c);
    setTodos(true);
    if (c.usuario && c.autor !== yo.id) setTexto(`@${c.usuario} `);
    campo.current?.focus();
  }
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando || !texto.trim()) return;
    setEnviando(true);
    setError("");
    const r = await comentar(trabajo, texto, respondo ? respondo.padre ?? respondo.id : null).catch(() => ({ error: "Sin conexión. Probá de nuevo.", comentario: undefined }));
    setEnviando(false);
    if (!r.comentario) return setError(r.error ?? "No pudimos enviarlo. Probá de nuevo.");
    const c = r.comentario;
    const suma = [...nuevos, { id: c.id, autor: c.autor, nombre: c.perfiles.nombre || "Miembro", usuario: c.perfiles.usuario ?? null, avatar: c.perfiles.avatar_url, texto: c.texto, padre: c.padre, hace: "ahora" }];
    setNuevos(suma);
    recordar(trabajo, { comentarios: suma });
    setTexto("");
    setRespondo(null);
  }
  async function borrar(id: string) {
    const r = await borrarComentario(id).catch(() => ({ error: "Sin conexión. Probá de nuevo." }));
    if (r.error) return setError(r.error);
    const suma = [...quitados, id];
    setQuitados(suma);
    recordar(trabajo, { sinComentarios: suma });
  }
  const fila = (c: DatosComentario) => (
    <div key={c.id} className={"comentario" + (c.padre ? " respuesta" : "")}>
      <Avatar nombre={c.nombre} foto={c.avatar} t={c.padre ? 24 : 30} />
      <div>
        <p><Link href={"/perfil/" + c.autor}><strong>{c.nombre}</strong></Link> <TextoRico texto={c.texto} /></p>
        <p className="comentario-pie"><time>{c.hace}</time><button type="button" onClick={() => responder(c)}>Responder</button>{(c.autor === yo.id || moderar) && <button type="button" onClick={() => borrar(c.id)}>Eliminar</button>}{c.autor !== yo.id && <Denunciar tipo="comentario" id={c.id} persona={{ id: c.autor, nombre: c.nombre }} />}</p>
      </div>
    </div>
  );
  return (
    <div className="comentarios">
      {!todos && ocultos > 0 && <button type="button" className="ver-todos" onClick={() => setTodos(true)}>Ver los {lista.length} comentarios</button>}
      {visibles.map((h) => <div key={h.id}>{fila(h)}{todos && lista.filter((c) => c.padre === h.id).map(fila)}</div>)}
      {error && <p className="trabajo-aviso" role="alert">{error}</p>}
      <SugerirPersonas texto={texto} elegir={(v) => { setTexto(v); campo.current?.focus(); }} />
      {respondo && <p className="respondiendo">Respondés a {respondo.nombre}<button type="button" onClick={() => { setRespondo(null); setTexto(""); }}>Cancelar</button></p>}
      <form onSubmit={enviar} className="comentar">
        <Avatar nombre={yo.nombre} foto={yo.foto} t={30} />
        <input ref={campo} name="texto" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={400} aria-label="Comentario" placeholder="Dejá un consejo o una pregunta" autoComplete="off" />
        {texto.trim() && <button disabled={enviando}>{enviando ? "Enviando…" : "Enviar"}</button>}
      </form>
    </div>
  );
}

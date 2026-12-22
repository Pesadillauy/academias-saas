/* eslint-disable @next/next/no-img-element -- URLs firmadas que vencen */
"use client";
import Link from "@/componentes/ui/Enlace";
import { useCallback, useEffect, useRef, useState } from "react";
import { abrirConversacion, enviarMensaje } from "@/acciones/mensajes";
import { avisosCambiaron } from "@/componentes/comun/Avisos";
import { Icono } from "@/componentes/ui/Icono";
import type { Mensaje } from "@/lib/mensajes";

const ZONA = { timeZone: "America/Montevideo" } as const;
const dia = (f: string) => new Date(f).toLocaleDateString("es-UY", { weekday: "short", day: "numeric", month: "short", ...ZONA });
const hora = (f: string) => new Date(f).toLocaleTimeString("es-UY", { hour: "2-digit", minute: "2-digit", ...ZONA });

export function Chat({ con, iniciales, puedeEscribir }: { con: string; iniciales: Mensaje[]; puedeEscribir: boolean }) {
  const [mensajes, setMensajes] = useState(iniciales);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const lista = useRef<HTMLDivElement>(null);

  const actualizar = useCallback(async () => {
    const nuevos = await abrirConversacion(con).catch(() => null);
    if (nuevos) setMensajes(nuevos);
  }, [con]);
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) void actualizar(); }, 6000);
    return () => clearInterval(t);
  }, [con, actualizar]);
  const cuantos = mensajes.length;
  // Al abrir y con cada mensaje nuevo: lo que se está leyendo no queda como pendiente en la barra.
  useEffect(() => { abrirConversacion(con).then(avisosCambiaron).catch(() => {}); }, [con, cuantos]);
  useEffect(() => { lista.current?.scrollTo(0, lista.current.scrollHeight); }, [cuantos, enviando]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t || enviando) return;
    setError("");
    setEnviando(t);
    setTexto("");
    const r = await enviarMensaje(con, t).catch(() => ({ error: "Sin conexión. Probá de nuevo." }));
    if (r.error) { setError(r.error); setTexto(t); } else await actualizar();
    setEnviando(null);
  }
  const ultimo = mensajes.at(-1);
  return (
    <>
      <div className="chat-lista" ref={lista} role="log" aria-label="Mensajes" tabIndex={0}>
        {mensajes.map((m, i) => (
          <div key={m.id} className="chat-fila">
            {(!i || dia(mensajes[i - 1].creado) !== dia(m.creado)) && <p className="chat-dia">{dia(m.creado)}</p>}
            <div className="globo" data-mio={m.mio || undefined}>
              {m.trabajo && <Link className="chat-trabajo" href={"/trabajo/" + m.trabajo.id}>{m.trabajo.foto && <img src={m.trabajo.foto} alt="" />}<span>Trabajo de {m.trabajo.autor}</span></Link>}
              {m.historia && <span className="chat-historia">{m.historia.foto && !m.historia.video && <img src={m.historia.foto} alt="" />}{m.mio ? "Respondiste a su historia" : "Respondió a tu historia"}</span>}
              {m.texto ? <p>{m.texto}</p> : !m.trabajo && <p>Compartió un trabajo que ya no está.</p>}
              <time dateTime={m.creado}>{hora(m.creado)}</time>
            </div>
          </div>
        ))}
        {enviando && <div className="chat-fila"><div className="globo" data-mio data-enviando><p>{enviando}</p><time>Enviando…</time></div></div>}
        {!enviando && ultimo?.mio && ultimo.leido && <p className="chat-visto">Visto</p>}
        {!cuantos && !enviando && puedeEscribir && <p className="chat-dia">Escribí el primer mensaje.</p>}
      </div>
      {error && <p className="chat-error" role="alert">{error}</p>}
      {puedeEscribir && (
        <form className="chat-escribir" onSubmit={enviar}>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500} placeholder="Escribí un mensaje" aria-label="Mensaje" autoComplete="off" />
          <button aria-label="Enviar" disabled={!texto.trim() || !!enviando}><Icono n="enviar" t={21} /></button>
        </form>
      )}
    </>
  );
}

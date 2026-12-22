"use client";
import Link from "@/componentes/ui/Enlace";
import { useEffect, useRef, useState } from "react";
import { enviarMensaje, misContactos, type Contacto } from "@/acciones/mensajes";
import { Avatar } from "@/componentes/ui/Avatar";
import { Icono } from "@/componentes/ui/Icono";
import { conBase } from "@/lib/rutas";

/** Enviar un trabajo a alguien de la comunidad o llevarlo afuera. Se monta al abrirla. */
export function Compartir({ trabajo, autor, cerrar }: { trabajo: string; autor: string; cerrar: () => void }) {
  const hoja = useRef<HTMLDialogElement>(null);
  const [contactos, setContactos] = useState<Contacto[] | null>(null);
  const [enviados, setEnviados] = useState<Record<string, "enviando" | "listo">>({});
  const [aviso, setAviso] = useState("");
  useEffect(() => {
    hoja.current?.showModal();
    misContactos().then(setContactos).catch(() => setContactos([]));
  }, []);
  const url = () => location.origin + conBase("/trabajo/" + trabajo);
  async function enviar(id: string) {
    setAviso("");
    setEnviados((x) => ({ ...x, [id]: "enviando" }));
    const r = await enviarMensaje(id, "", { trabajo }).catch(() => ({ error: "Sin conexión. Probá de nuevo." }));
    if (r.error) setAviso(r.error);
    setEnviados(({ [id]: _, ...resto }) => (r.error ? resto : { ...resto, [id]: "listo" }));
  }
  async function copiar() {
    try { await navigator.clipboard.writeText(url()); setAviso("Enlace copiado."); } catch { setAviso("No pudimos copiar el enlace."); }
  }
  async function afuera() {
    if (!navigator.share) return copiar();
    await navigator.share({ title: `Trabajo de ${autor} en PulsoLook`, url: url() }).catch(() => {});
  }
  return (
    <dialog ref={hoja} className="hoja" aria-label="Compartir" onClose={cerrar} onClick={(e) => { if (e.target === hoja.current) hoja.current?.close(); }}>
      <header><h2>Compartir</h2><button type="button" aria-label="Cerrar" onClick={() => hoja.current?.close()}><Icono n="cerrar" /></button></header>
      {!contactos ? <p role="status">Buscando tus conversaciones…</p> : !contactos.length
        ? <p>Acá van a aparecer las personas con las que hables. Para empezar, entrá a un perfil desde <Link href="/descubrir">Explorar</Link> y tocá Mensaje.</p>
        : <ul>{contactos.map((c) => <li key={c.id}><Avatar nombre={c.nombre} foto={c.foto} t={42} /><strong>{c.nombre}</strong><button type="button" className="boton-seguir" aria-pressed={enviados[c.id] === "listo"} disabled={!!enviados[c.id]} onClick={() => enviar(c.id)}>{enviados[c.id] === "listo" ? "Enviado" : enviados[c.id] ? "Enviando…" : "Enviar"}</button></li>)}</ul>}
      {aviso && <p role="status">{aviso}</p>}
      <footer><button type="button" className="boton-2" onClick={copiar}><Icono n="enlace" t={18} />Copiar enlace</button><button type="button" className="boton-2" onClick={afuera}><Icono n="enviar" t={18} />Otra app</button></footer>
    </dialog>
  );
}

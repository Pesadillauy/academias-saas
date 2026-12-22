"use client";
import Link from "@/componentes/ui/Enlace";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { bloquear, denunciar } from "@/acciones/cuidado";
import { Icono } from "@/componentes/ui/Icono";
import { MOTIVOS } from "@/dominio/cuidado";

type Props = {
  /** Una fila de `denuncia_tipos` en la base. */
  tipo: string; id: string;
  /** Quien publicó, para ofrecer bloquear. */
  persona?: { id: string; nombre: string } | null;
};

/** Botón de denunciar con su ventana. Sirve para cualquier cosa que esté en `denuncia_tipos`. */
export function Denunciar({ texto = "Denunciar", className, ...p }: Props & { texto?: string; className?: string }) {
  const [abierta, setAbierta] = useState(false);
  return <>
    <button type="button" className={className} onClick={() => setAbierta(true)}>{texto}</button>
    {/* Fuera del menú que la abre: si el menú se cierra, la ventana sigue. */}
    {abierta && createPortal(<Ventana {...p} cerrar={() => setAbierta(false)} />, document.body)}
  </>;
}

function Ventana({ tipo, id, persona, cerrar }: Props & { cerrar: () => void }) {
  const router = useRouter();
  const hoja = useRef<HTMLDialogElement>(null);
  const [motivo, setMotivo] = useState("");
  const [detalle, setDetalle] = useState("");
  const [estado, setEstado] = useState<"" | "enviando" | "lista" | "bloqueada">("");
  const [error, setError] = useState("");
  useEffect(() => { hoja.current?.showModal(); }, []);
  async function hacer(accion: () => Promise<{ error?: string }>, bien: "lista" | "bloqueada", mal: "" | "lista") {
    setError("");
    setEstado("enviando");
    const r = await accion().catch(() => ({ error: "Sin conexión. Probá de nuevo." }));
    setError(r.error ?? "");
    setEstado(r.error ? mal : bien);
  }
  const nombre = persona?.nombre.split(" ")[0] || "esta persona";
  return (
    <dialog ref={hoja} className="hoja denunciar" aria-label="Denunciar" onKeyDown={(e) => e.stopPropagation()}
      onClose={(e) => { e.stopPropagation(); cerrar(); if (estado === "bloqueada") router.refresh(); }} onClick={(e) => { e.stopPropagation(); if (e.target === hoja.current) hoja.current?.close(); }}>
      <header><h2>{estado === "lista" ? "Gracias por avisar" : estado === "bloqueada" ? "Bloqueaste a " + nombre : "¿Qué está mal?"}</h2><button type="button" aria-label="Cerrar" onClick={() => hoja.current?.close()}><Icono n="cerrar" /></button></header>
      {estado === "bloqueada" ? <p role="status">Ya no pueden ver lo que publica el otro ni escribirse. No le avisamos. Podés deshacerlo desde Mi perfil.</p>
        : estado === "lista" ? <>
          <p role="status">La vamos a revisar. No le decimos a nadie que fuiste vos. El resultado queda en <Link href="/ayuda/pedidos">Mis pedidos</Link>.</p>
          {error && <p role="alert">{error}</p>}
          <footer>
            {persona && <button type="button" className="boton-2" onClick={() => hacer(() => bloquear(persona.id), "bloqueada", "lista")}>Bloquear a {nombre}</button>}
            <button type="button" className="boton" onClick={() => hoja.current?.close()}>Listo</button>
          </footer>
        </> : <>
          <fieldset><legend className="sr-only">Motivo</legend>
            {MOTIVOS.map(([k, t]) => <label key={k}><input type="radio" name="motivo-denuncia" value={k} checked={motivo === k} onChange={() => setMotivo(k)} />{t}</label>)}
          </fieldset>
          {motivo && <label className="detalle">Contanos más, si querés<textarea rows={2} maxLength={500} value={detalle} onChange={(e) => setDetalle(e.target.value)} /></label>}
          {tipo === "mensajes" && <p>Para poder revisarlo, vamos a leer los últimos 10 mensajes de esta conversación.</p>}
          {error && <p role="alert">{error}</p>}
          <footer><button type="button" className="boton" disabled={!motivo || estado === "enviando"} onClick={() => hacer(() => denunciar(tipo, id, motivo, detalle), "lista", "")}>{estado === "enviando" ? "Enviando…" : "Enviar denuncia"}</button></footer>
        </>}
    </dialog>
  );
}

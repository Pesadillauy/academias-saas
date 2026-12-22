"use client";
import { useEffect, useRef, useState } from "react";
import { conexion, descripcion } from "@/componentes/vivo/conexion";
import { conBase } from "@/lib/rutas";

type Respuesta = { rol?: "docente" | "alumno"; otro?: boolean; ronda?: string; sdp?: string | null; reentrar?: boolean };
class Terminada extends Error {}

async function pedir(datos: Record<string, string>): Promise<Respuesta> {
  const r = await fetch(conBase("/api/llamada"), { method: "POST", headers: { "content-type": "application/json", "x-academias": "llamada" }, body: JSON.stringify(datos), keepalive: datos.op === "salir", ...(datos.op !== "salir" && { signal: AbortSignal.timeout(12000) }) });
  const d = await r.json().catch(() => ({}));
  if (r.ok || d.reentrar) return d;
  throw d.fin ? new Terminada(d.mensaje) : new Error(d.mensaje || "Se cortó la conexión");
}
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Videollamada directa entre dos dispositivos. El docente propone la conexión y el alumno responde. */
export function Llamada({ reserva, con }: { reserva: string; con: string }) {
  const mio = useRef<HTMLVideoElement>(null), suyo = useRef<HTMLVideoElement>(null);
  const medio = useRef<MediaStream | null>(null), par = useRef<RTCPeerConnection | null>(null), cortar = useRef<(() => void) | null>(null);
  const [fase, pasar] = useState<"antes" | "abriendo" | "adentro" | "fin">("antes");
  const [aviso, avisar] = useState(""), [juntos, reunir] = useState(false);
  const [audio, sonido] = useState(true), [imagen, camara] = useState(true), [frontal, mirar] = useState(true);

  useEffect(() => {
    const salir = () => cortar.current?.();
    window.addEventListener("pagehide", salir);
    return () => { window.removeEventListener("pagehide", salir); salir(); };
  }, []);

  function terminar(mensaje: string) {
    cortar.current?.();
    pasar("fin"); reunir(false); avisar(mensaje);
  }

  async function entrar() {
    if (fase === "abriendo") return;
    pasar("abriendo"); avisar("");
    let stream: MediaStream;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) throw new Error("Abrí esta página en Chrome o Safari actualizado.");
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: { facingMode: { ideal: "user" }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    } catch (e) {
      pasar("antes");
      return avisar(e instanceof DOMException ? (e.name === "NotAllowedError" ? "Permití la cámara y el micrófono en tu navegador y volvé a tocar Entrar." : "No pudimos abrir la cámara. Cerrá otras apps que la estén usando.") : (e as Error).message);
    }
    medio.current = stream;
    if (mio.current) mio.current.srcObject = stream;
    const cliente = crypto.randomUUID();
    let activo = true, ronda = "", rol: Respuesta["rol"], fallas = 0, respondida = false;
    cortar.current = () => {
      if (!activo) return;
      activo = false; cortar.current = null;
      par.current?.close(); par.current = null;
      stream.getTracks().forEach((t) => t.stop()); medio.current?.getTracks().forEach((t) => t.stop()); medio.current = null;
      void pedir({ op: "salir", reserva, cliente }).catch(() => {});
    };

    const conectar = async (r: string) => {
      const pc = await conexion();
      if (!activo) { pc.close(); throw new Error(); }
      par.current?.close();
      par.current = pc; respondida = false; reunir(false);
      for (const t of medio.current?.getTracks() ?? []) pc.addTrack(t, medio.current!);
      pc.ontrack = ({ streams }) => { if (suyo.current && suyo.current.srcObject !== streams[0]) { suyo.current.srcObject = streams[0]; void suyo.current.play().catch(() => {}); } };
      const pedirOtra = () => { if (par.current === pc && activo) void pedir({ op: "reiniciar", reserva, cliente, ronda: r }).catch(() => {}); };
      const espera = setTimeout(() => { if (par.current === pc && pc.connectionState !== "connected") { avisar("Cuesta conectar. Si sigue así, los dos prueben con otra red."); pedirOtra(); } }, 25000);
      pc.onconnectionstatechange = () => {
        if (par.current !== pc) return;
        if (pc.connectionState === "connected") { clearTimeout(espera); reunir(true); avisar(""); }
        if (pc.connectionState === "disconnected") avisar("Reconectando…");
        if (pc.connectionState === "failed") { reunir(false); avisar("Se cortó. Reconectando…"); pedirOtra(); }
      };
      return pc;
    };

    for (let i = 1; !rol; i++) {
      try { rol = (await pedir({ op: "entrar", reserva, cliente })).rol; }
      catch (e) {
        if (!activo) return;
        if (e instanceof Terminada || i > 5) return terminar((e as Error).message);
        await dormir(1000 * i);
      }
    }
    if (!activo) return;
    pasar("adentro"); avisar(`Esperando a ${con}…`);

    let intento = "";
    while (activo) {
      try {
        const v = await pedir({ op: "ver", reserva, cliente });
        if (!activo) break;
        fallas = 0;
        if (v.reentrar) { rol = (await pedir({ op: "entrar", reserva, cliente, ...(ronda && par.current?.connectionState === "connected" && { ronda }) })).rol; continue; }
        if (v.ronda !== ronda) {
          ronda = v.ronda!; intento = "";
          // Salió a propósito: no queda su última imagen congelada.
          if (!v.otro) { par.current?.close(); par.current = null; }
        }
        const conectado = par.current?.connectionState === "connected";
        if (!v.otro && !conectado) { reunir(false); avisar(`Esperando a ${con}…`); }
        if (rol === "docente") {
          if (v.otro && intento !== ronda) {
            intento = ronda; avisar("Conectando…");
            const de = ronda, pc = await conectar(ronda);
            await pedir({ op: "senal", reserva, cliente, ronda: de, sdp: await descripcion(pc, await pc.createOffer()) });
          } else if (v.sdp && !respondida && par.current?.signalingState === "have-local-offer") {
            respondida = true;
            await par.current.setRemoteDescription({ type: "answer", sdp: v.sdp });
          }
        } else if (v.sdp && intento !== ronda) {
          intento = ronda; avisar("Conectando…");
          const de = ronda, pc = await conectar(ronda);
          await pc.setRemoteDescription({ type: "offer", sdp: v.sdp });
          await pedir({ op: "senal", reserva, cliente, ronda: de, sdp: await descripcion(pc, await pc.createAnswer()) });
        }
      } catch (e) {
        if (!activo) break;
        if (e instanceof Terminada) return terminar(e.message);
        if (par.current?.connectionState !== "connected") intento = "";
        // Mientras el video siga andando, un corte con el servidor no molesta.
        if (++fallas > 3 && par.current?.connectionState !== "connected") avisar("Sin conexión. Seguimos intentando…");
      }
      await dormir(par.current?.connectionState === "connected" ? 4000 : 1500);
    }
  }

  async function girar() {
    const actual = medio.current, viejo = actual?.getVideoTracks()[0];
    if (!actual || !viejo) return;
    const volver = async (a: boolean) => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: a ? "user" : "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } });
    // Muchos celulares no dejan abrir la segunda cámara hasta soltar la primera.
    viejo.stop();
    let nuevo: MediaStreamTrack, a = !frontal;
    try { nuevo = (await volver(a)).getVideoTracks()[0]; }
    catch { a = frontal; try { nuevo = (await volver(a)).getVideoTracks()[0]; } catch { return avisar("No pudimos cambiar de cámara."); } }
    if (medio.current !== actual) return nuevo.stop();
    nuevo.enabled = imagen;
    actual.removeTrack(viejo); actual.addTrack(nuevo);
    await par.current?.getSenders().find((s) => s.track === viejo || s.track?.kind === "video")?.replaceTrack(nuevo);
    if (mio.current) mio.current.srcObject = actual;
    mirar(a);
  }
  const prender = (tipo: "audio" | "video", si: boolean) => { medio.current?.getTracks().filter((t) => t.kind === tipo).forEach((t) => { t.enabled = si; }); (tipo === "audio" ? sonido : camara)(si); };

  const dentro = fase === "adentro";
  return (
    <div className="llamada" data-solo={juntos ? undefined : ""}>
      <video ref={suyo} className="otro" autoPlay playsInline hidden={!juntos} />
      <video ref={mio} className={"yo" + (frontal ? " espejo" : "")} autoPlay playsInline muted hidden={!dentro} />
      {dentro && aviso && <p className="aviso" role="status">{aviso}</p>}
      {!dentro && (
        <div className="entrada">
          {fase === "fin" ? <p role="status">{aviso || "Saliste de la videollamada."}</p>
            : aviso ? <p role="alert">{aviso}</p>
            : <p>Vamos a pedirte permiso para usar la cámara y el micrófono. El video va directo entre ustedes dos, no se graba, y cada uno podría ver la dirección de internet del otro.</p>}
          <button type="button" className="entrar" disabled={fase === "abriendo"} onClick={entrar}>{fase === "abriendo" ? "Abriendo…" : fase === "fin" ? "Volver a entrar" : "Entrar"}</button>
        </div>
      )}
      {dentro && (
        <div className="controles">
          <button type="button" aria-pressed={!audio} onClick={() => prender("audio", !audio)}>{audio ? "Silenciar" : "Activar micrófono"}</button>
          <button type="button" aria-pressed={!imagen} onClick={() => prender("video", !imagen)}>{imagen ? "Apagar cámara" : "Prender cámara"}</button>
          <button type="button" onClick={girar}>Girar cámara</button>
          <button type="button" className="cortar" onClick={() => terminar("Saliste de la videollamada. Podés volver a entrar mientras dure tu horario.")}>Salir</button>
        </div>
      )}
    </div>
  );
}

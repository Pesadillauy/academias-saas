"use client";
import { useEffect, useRef, useState } from "react";
import { Icono } from "@/componentes/ui/Icono";

const MAXIMO = 60;
const ESPERA_VIDEO = 300;
// H.264 primero: es lo que se ve en cualquier celular.
const FORMATOS = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];

async function pedir(lado: "environment" | "user", conAudio: boolean): Promise<MediaStream> {
  const video = { facingMode: { ideal: lado }, width: { ideal: 1920 }, height: { ideal: 1080 }, aspectRatio: { ideal: 16 / 9 } };
  if (!conAudio) return navigator.mediaDevices.getUserMedia({ video });
  // Sin micrófono igual se puede: el video sale mudo.
  return navigator.mediaDevices.getUserMedia({ video, audio: true }).catch(() => navigator.mediaDevices.getUserMedia({ video }));
}

/** Cámara a pantalla completa. Tocar saca una foto y mantener apretado graba. Si el navegador no la deja abrir, ofrece la del teléfono. */
export function Camara({ permite, alCapturar, galeria, cerrar }: {
  permite: "todo" | "foto" | "video"; alCapturar: (f: File) => void; galeria: () => void; cerrar: () => void;
}) {
  const visor = useRef<HTMLVideoElement>(null);
  const flujo = useRef<MediaStream | null>(null);
  const grabador = useRef<MediaRecorder | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const apretado = useRef(false);
  const [lado, setLado] = useState<"environment" | "user">("environment");
  const [modo, setModo] = useState<"foto" | "video">(permite === "video" ? "video" : "foto");
  const [intento, setIntento] = useState(0);
  const [listo, setListo] = useState(false);
  const [varias, setVarias] = useState(false);
  const [mudo, setMudo] = useState(false);
  const [grabando, setGrabando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [falla, setFalla] = useState<"" | "permiso" | "camara">("");

  useEffect(() => {
    let activo = true;
    const abrir = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Sin cámara");
        const s = await pedir(lado, permite !== "foto");
        if (!activo) return s.getTracks().forEach((t) => t.stop());
        flujo.current = s;
        setMudo(permite !== "foto" && !s.getAudioTracks().length);
        if (visor.current) { visor.current.srcObject = s; visor.current.play().catch(() => {}); }
        const equipos = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (activo) setVarias(equipos.filter((x) => x.kind === "videoinput").length > 1);
      } catch (e) {
        if (activo) setFalla(e instanceof DOMException && e.name === "NotAllowedError" ? "permiso" : "camara");
      }
    };
    void abrir();
    return () => {
      activo = false;
      clearTimeout(espera.current);
      const g = grabador.current;
      grabador.current = null;
      if (g && g.state !== "inactive") g.stop();
      flujo.current?.getTracks().forEach((t) => t.stop());
      flujo.current = null;
    };
  }, [lado, permite, intento]);

  useEffect(() => {
    // Al salir de la app se corta la grabación; al volver, el teléfono puede haber apagado la cámara.
    const cambio = () => {
      if (document.hidden) { if (grabador.current?.state === "recording") grabador.current.stop(); }
      else if (flujo.current?.getVideoTracks().some((t) => t.readyState === "ended")) reabrir();
    };
    document.addEventListener("visibilitychange", cambio);
    return () => document.removeEventListener("visibilitychange", cambio);
  }, []);

  useEffect(() => {
    if (!grabando) return;
    const inicio = Date.now();
    const id = setInterval(() => {
      const s = (Date.now() - inicio) / 1000;
      setSegundos(s);
      if (s >= MAXIMO && grabador.current?.state === "recording") grabador.current.stop();
    }, 200);
    return () => clearInterval(id);
  }, [grabando]);

  function reabrir() { setListo(false); setFalla(""); setIntento((n) => n + 1); }
  function girar() { setListo(false); setLado(lado === "user" ? "environment" : "user"); }

  function foto() {
    const v = visor.current;
    if (!v?.videoWidth) return;
    // Se recorta a lo que se ve en pantalla.
    const proporcion = v.clientWidth / v.clientHeight;
    const ancho = Math.min(v.videoWidth, v.videoHeight * proporcion), alto = Math.min(v.videoHeight, v.videoWidth / proporcion);
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(ancho);
    lienzo.height = Math.round(alto);
    lienzo.getContext("2d")!.drawImage(v, (v.videoWidth - ancho) / 2, (v.videoHeight - alto) / 2, ancho, alto, 0, 0, lienzo.width, lienzo.height);
    lienzo.toBlob((b) => { if (b) alCapturar(new File([b], "foto.jpg", { type: "image/jpeg" })); }, "image/jpeg", 0.92);
  }

  function grabar() {
    const s = flujo.current;
    if (!s || grabador.current) return;
    try {
      const mimeType = FORMATOS.find((t) => MediaRecorder.isTypeSupported(t));
      const g = new MediaRecorder(s, { mimeType, videoBitsPerSecond: 4000000, audioBitsPerSecond: 128000 });
      const partes: Blob[] = [];
      g.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
      g.onstop = () => {
        // Si se cerró la cámara, lo grabado se descarta.
        if (grabador.current !== g) return;
        grabador.current = null;
        setGrabando(false);
        const tipo = (g.mimeType || mimeType || "").startsWith("video/webm") ? "video/webm" : "video/mp4";
        if (partes.length) alCapturar(new File(partes, tipo === "video/webm" ? "video.webm" : "video.mp4", { type: tipo }));
      };
      g.start();
      grabador.current = g;
      setSegundos(0);
      setGrabando(true);
    } catch {
      grabador.current = null;
      setFalla("camara");
    }
  }
  const parar = () => { if (grabador.current?.state === "recording") grabador.current.stop(); };

  function apretar(e: React.PointerEvent<HTMLButtonElement>) {
    if (modo !== "foto" || !e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    apretado.current = true;
    if (permite === "todo") espera.current = setTimeout(grabar, ESPERA_VIDEO);
  }
  function soltar(cancelado: boolean) {
    if (!apretado.current) return;
    apretado.current = false;
    clearTimeout(espera.current);
    if (grabador.current) parar();
    else if (!cancelado) foto();
  }
  // En modo foto el dedo ya lo resuelve soltar(); el clic queda para el teclado y para el modo video.
  function clic(e: React.MouseEvent) {
    if (modo === "video") { if (grabando) parar(); else grabar(); }
    else if (e.detail === 0) foto();
  }

  const nativa = (tipo: "image" | "video", nombre: string) => (
    <label className="boton"><Icono n={tipo === "image" ? "foto" : "video"} />{nombre}
      <input type="file" className="sr-only" accept={tipo + "/*"} capture="environment" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) alCapturar(f); }} />
    </label>
  );

  return (
    <div className="camara" role="group" aria-label="Cámara">
      <div className="camara-caja">
        <video ref={visor} muted playsInline autoPlay className={lado === "user" ? "espejo" : undefined} onPlaying={() => setListo(true)} />
        <header>
          <button type="button" aria-label="Cerrar la cámara" onClick={cerrar}><Icono n="cerrar" t={26} /></button>
          {grabando && <span className="camara-reloj" role="timer">{`0:${String(Math.min(59, Math.floor(segundos))).padStart(2, "0")}`}</span>}
          {mudo && !falla && <small>Sin micrófono: el video sale sin sonido</small>}
        </header>
        {falla ? (
          <div className="camara-falla" role="alert">
            <strong>{falla === "permiso" ? "Falta el permiso de la cámara" : "No pudimos abrir la cámara acá"}</strong>
            <p>{falla === "permiso" ? "Permitila en los ajustes del navegador para esta página, o usá la cámara del teléfono." : "Puede que otra app la esté usando. También podés usar la cámara del teléfono."}</p>
            {permite !== "video" && nativa("image", "Sacar una foto")}
            {permite !== "foto" && nativa("video", "Grabar un video")}
            <button type="button" className="boton-2" onClick={galeria}><Icono n="galeria" />Elegir de la galería</button>
            <button type="button" className="camara-reintentar" onClick={reabrir}>Probar de nuevo</button>
          </div>
        ) : (
          <footer>
            {!grabando && permite === "todo" && <p>{modo === "foto" ? "Tocá para una foto, mantené para grabar" : "Tocá para empezar a grabar"}</p>}
            <div className="camara-mandos">
              <button type="button" className="camara-lado" hidden={grabando} onClick={galeria}><i><Icono n="galeria" t={24} /></i>Galería</button>
              <button type="button" className="disparador" data-modo={modo} data-grabando={grabando || undefined} disabled={!listo}
                aria-label={grabando ? "Terminar de grabar" : modo === "foto" ? "Sacar foto" : "Grabar video"}
                style={{ "--avance": `${(segundos / MAXIMO) * 360}deg` } as React.CSSProperties}
                onPointerDown={apretar} onPointerUp={() => soltar(false)} onPointerCancel={() => soltar(true)} onContextMenu={(e) => e.preventDefault()} onClick={clic}><i /></button>
              <button type="button" className="camara-lado" hidden={grabando || !varias} onClick={girar}><i><Icono n="girar" t={24} /></i>Girar</button>
            </div>
            {permite === "todo" && (
              <div className="camara-modos" role="group" aria-label="Qué capturar" hidden={grabando}>
                {(["foto", "video"] as const).map((m) => <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)}>{m === "foto" ? "Foto" : "Video"}</button>)}
              </div>
            )}
          </footer>
        )}
      </div>
    </div>
  );
}

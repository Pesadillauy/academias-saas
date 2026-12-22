// Imita la parte de Cloudflare Realtime que usan los vivos, para probar sin cuenta ni costo.
// Habla el mismo idioma (src/adaptadores/reparto/cloudflare.ts), pero no mide la capacidad de Cloudflare.
// Uso: node scripts/vivo/reparto-simulado.mjs [puerto]
import http from "node:http";
import { MediaStreamTrack, RTCPeerConnection, RTCRtpCodecParameters, useAbsSendTime as tiempo, useSdesMid as mid, useSdesRTPStreamId as rid } from "werift";

const codecs = () => ({ video: [new RTCRtpCodecParameters({ mimeType: "video/VP8", clockRate: 90000, rtcpFeedback: [{ type: "nack" }, { type: "nack", parameter: "pli" }, { type: "goog-remb" }] })], audio: [new RTCRtpCodecParameters({ mimeType: "audio/opus", clockRate: 48000, channels: 2 })] });
const sesiones = new Map();
const nueva = () => { const pc = new RTCPeerConnection({ codecs: codecs(), headerExtensions: { video: [mid(), rid(), tiempo()], audio: [mid()] }, iceServers: [] }), id = crypto.randomUUID(); sesiones.set(id, { pc, pistas: {}, salidas: [] }); return id; };

async function publicar(s, { sessionDescription, tracks }) {
  const llega = (pista, via) => {
    const nombre = tracks.find((t) => t.mid === via.mid)?.trackName;
    // De las dos calidades alcanza con una: acá no se prueba el cambio entre ellas.
    if (!nombre || (pista.rid && pista.rid !== "b") || s.pistas[nombre]) return;
    s.pistas[nombre] = { pista, via };
    pista.onReceiveRtp.subscribe((rtp) => { s.pistas[nombre].ssrc = rtp.header.ssrc; for (const e of s.salidas) if (e.nombre === nombre) e.pista.writeRtp(rtp.clone()); });
  };
  s.pc.ontrack = ({ track, transceiver }) => llega(track, transceiver);
  await s.pc.setRemoteDescription(sessionDescription);
  // Cada calidad del video aparece como una pista aparte.
  for (const via of s.pc.getTransceivers()) { for (const t of via.receiver.tracks) llega(t, via); via.onTrack.subscribe(llega); }
  await s.pc.setLocalDescription(await s.pc.createAnswer());
  return { sessionDescription: s.pc.localDescription, tracks: tracks.map((t) => ({ mid: t.mid, trackName: t.trackName })) };
}
async function recibir(s, { tracks }) {
  for (const t of tracks) {
    const de = sesiones.get(t.sessionId);
    if (de?.pc.connectionState !== "connected") return { tracks: [{ errorCode: "not_found_track_error", errorDescription: "Track not found" }] };
    const pista = new MediaStreamTrack({ kind: t.trackName }), via = s.pc.addTransceiver(pista, { direction: "sendonly" });
    const salida = { nombre: t.trackName, pista };
    de.salidas.push(salida);
    const cuadro = () => { const p = de.pistas.video; if (p?.ssrc) void p.via.receiver.sendRtcpPLI(p.ssrc).catch(() => {}); };
    via.sender.onPictureLossIndication.subscribe(cuadro);
    s.pc.connectionStateChange.subscribe((e) => { if (e === "connected") cuadro(); if (e === "closed" || e === "failed") de.salidas = de.salidas.filter((x) => x !== salida); });
  }
  await s.pc.setLocalDescription(await s.pc.createOffer());
  return { requiresImmediateRenegotiation: true, sessionDescription: s.pc.localDescription, tracks: [] };
}

http.createServer(async (req, res) => {
  const responder = (d, estado = 200) => { res.writeHead(estado, { "content-type": "application/json" }); res.end(JSON.stringify(d)); };
  let texto = "";
  for await (const x of req) texto += x;
  try {
    const cuerpo = texto ? JSON.parse(texto) : {}, [, id, accion] = /sessions\/([^/]+)\/?(.*)$/.exec(req.url) ?? [];
    if (id === "new") return responder({ sessionId: nueva() }, 201);
    const s = sesiones.get(id);
    if (!s) return responder({ errorCode: "session_error", errorDescription: "Session not found" }, 410);
    if (accion === "tracks/new") return responder(await (cuerpo.sessionDescription ? publicar(s, cuerpo) : recibir(s, cuerpo)));
    if (accion === "renegotiate") { await s.pc.setRemoteDescription(cuerpo.sessionDescription); return responder({}); }
    responder({ errorCode: "no_existe" }, 404);
  } catch (e) { console.error(e); responder({ errorCode: "simulado", errorDescription: String(e) }, 500); }
}).listen(Number(process.argv[2] ?? 3900));
process.on("uncaughtException", (e) => console.error("[reparto simulado]", e.message));

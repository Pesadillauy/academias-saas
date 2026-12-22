"use client";
import {Chat} from "./Chat";
import {useEffect,useRef,useState} from "react";
import {ClaseTerminada,Rechazada,conexion,descripcion,dormir,enviar,type Participante} from "./conexion";
import {Grabador} from "@/componentes/video/grabador";

/** Clase con fecha que se va a empezar ahora. */
export interface Programada{id:string;titulo:string;curso:string;grabar:boolean}
interface Props{/** Un proveedor reparte el video: se sube una sola vez. */reparto?:boolean;programada?:Programada;academia?:string;cursos?:{id:string;titulo:string}[];cupos?:number;grabacion?:boolean}
export function Estudio({reparto=false,programada,academia,cursos=[],cupos=0,grabacion=false}:Props){
 const [restante,reloj]=useState(3600);
 const video=useRef<HTMLVideoElement>(null),medio=useRef<MediaStream|null>(null),contador=useRef(0);
 const sala=useRef(""),pares=useRef(new Map<string,RTCPeerConnection>()),control=useRef<AbortController|null>(null);
 const [curso,setCurso]=useState(programada?.curso||cursos[0]?.id||""),[titulo,setTitulo]=useState(programada?.titulo||"");
 const [error,setError]=useState(""),[ocupado,busy]=useState(false),[listo,preparado]=useState(false);
 const [idSala,guardarSala]=useState("");
 const [enVivo,emitir]=useState(false),[audio,sonido]=useState(true),[viendo,total]=useState(0);
 const [camaras,dispositivos]=useState<MediaDeviceInfo[]>([]),[fuente,elegir]=useState(""),[frontal,esFrontal]=useState(false);
 const [fin,finalizada]=useState(false),[confirmar,preguntar]=useState(false);
 const grabador=useRef<Grabador|null>(null),[quiereGrabar,elegirGrabar]=useState(grabacion&&!!programada?.grabar),[grabando,marcarGrabando]=useState(false);
 const [replay,avisarReplay]=useState<""|"subiendo"|"listo"|"error">("");
 const medidor=useRef<HTMLMeterElement>(null);
 const [sinSenal,avisarSenal]=useState(false),[sinCamara,avisarCamara]=useState(false);
 useEffect(()=>{
  if(replay!=="subiendo"&&!enVivo)return;
  const avisar=(e:BeforeUnloadEvent)=>e.preventDefault();
  window.addEventListener("beforeunload",avisar);
  return ()=>window.removeEventListener("beforeunload",avisar);
 },[replay,enVivo]);
 function cerrarGrabacion(){
  const g=grabador.current;grabador.current=null;marcarGrabando(false);
  if(!g)return;
  avisarReplay("subiendo");
  void g.terminar().then(()=>avisarReplay("listo"),()=>avisarReplay("error"));
 }
 useEffect(()=>{
   function salir(e?:Event){
    contador.current++;
    control.current?.abort();control.current=null;
    const g=grabador.current;grabador.current=null;
    // Al cambiar de pantalla dentro de la app la subida sigue; al cerrar la pestaña se pierde.
    if(e)g?.abandonar();else void g?.terminar().catch(()=>{});
    medio.current?.getTracks().forEach(t=>t.stop());medio.current=null;
    pares.current.forEach(pc=>pc.close());pares.current.clear();
    if(sala.current){void enviar({op:"fin",sesion:sala.current}).catch(()=>{});sala.current=""}
   }
   window.addEventListener("pagehide",salir);
   return ()=>{window.removeEventListener("pagehide",salir);salir()};
 },[]);
 useEffect(()=>{
  if(!listo||!medio.current||!window.AudioContext||!medidor.current)return;
  const ctx=new AudioContext(),analizador=ctx.createAnalyser();
  ctx.createMediaStreamSource(medio.current).connect(analizador);
  const buffer=new Uint8Array(analizador.fftSize);
  void ctx.resume().catch(()=>{});
  const id=setInterval(()=>{analizador.getByteTimeDomainData(buffer);let pico=0;for(const n of buffer)pico=Math.max(pico,Math.abs(n-128));if(medidor.current)medidor.current.value=audio?Math.min(1,pico/40):0},100);
  return ()=>{clearInterval(id);void ctx.close()};
 },[listo,audio]);
 function cerrar(){
  contador.current++;control.current?.abort();control.current=null;
  const sesion=sala.current;sala.current="";
  cerrarGrabacion();
  medio.current?.getTracks().forEach(t=>t.stop());medio.current=null;
  if(video.current)video.current.srcObject=null;
  pares.current.forEach(pc=>pc.close());pares.current.clear();
  preparado(false);emitir(false);avisarSenal(false);avisarCamara(false);total(0);preguntar(false);busy(false);sonido(true);finalizada(!!sesion);
  if(sesion)void enviar({op:"fin",sesion}).catch(()=>setError("Tu cámara se apagó. La sala se cerrará al vencer la conexión."));
 }
 async function camara(id?:string){
  if(ocupado||grabando)return;
  const turno=++contador.current;
  busy(true);setError("");finalizada(false);
  const previo=medio.current;
  try{
   if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection)throw new Error("Necesitás Chrome o Safari actualizado y una conexión HTTPS.");
   const trasera=previo?frontal:true;
   const opciones:MediaTrackConstraints={width:{ideal:960},height:{ideal:540},frameRate:{ideal:24,max:30},...(id?{deviceId:{exact:id}}:{facingMode:{ideal:trasera?"environment":"user"}})};
   let stream:MediaStream;
   // Si el micrófono también se apagó (una llamada, otra app), se vuelve a pedir junto con la cámara.
   const conAudio=!previo?.getAudioTracks().some(t=>t.readyState==="live");
   try{stream=await navigator.mediaDevices.getUserMedia({video:opciones,audio:conAudio})}
   catch(e){
    if(!previo||!(e instanceof DOMException)||!["NotReadableError","AbortError"].includes(e.name))throw e;
    previo.getVideoTracks().forEach(t=>t.stop());
    stream=await navigator.mediaDevices.getUserMedia({video:opciones,audio:conAudio});
   }
   if(turno!==contador.current){stream.getTracks().forEach(t=>t.stop());return}
   const track=stream.getVideoTracks()[0];
   if(previo){
     previo.getVideoTracks().forEach(t=>{previo.removeTrack(t);t.stop()});previo.addTrack(track);
     const voz=stream.getAudioTracks()[0];
     if(voz){voz.enabled=audio;previo.getAudioTracks().forEach(t=>{previo.removeTrack(t);t.stop()});previo.addTrack(voz)}
     await Promise.all([...pares.current.values()].flatMap(pc=>pc.getSenders().map(s=>s.track?.kind==="video"?s.replaceTrack(track):voz&&s.track?.kind==="audio"?s.replaceTrack(voz):undefined)));
   }else medio.current=stream;
   if(turno!==contador.current)return;
   track.onended=()=>{
    if(medio.current?.getVideoTracks()[0]!==track)return;
    if(sala.current){avisarCamara(true);return}
    cerrar();setError("Se interrumpió la cámara. Volvé a conectarla.");
   };
   avisarCamara(false);
   if(video.current){video.current.srcObject=medio.current;void video.current.play().catch(()=>{})}
   const cfg=track.getSettings();elegir(cfg.deviceId||"");esFrontal(cfg.facingMode==="user");
   preparado(true);dispositivos((await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==="videoinput"));
  }catch(e){
    if(turno!==contador.current)return;
    // En plena clase no se cierra la sala por un problema de cámara: queda el botón para volver a prenderla.
    if(!previo?.getVideoTracks().some(t=>t.readyState==="live")){if(sala.current)avisarCamara(true);else cerrar()}
    setError(e instanceof DOMException&&e.name==="NotAllowedError"?"Permití cámara y micrófono en los ajustes del navegador y volvé a probar.":!navigator.mediaDevices?"Abrí la prueba en Safari o Chrome con HTTPS.":"No pudimos abrir la cámara. Cerrá otras apps que la estén usando y reintentá.");
  }finally{if(turno===contador.current)busy(false)}
 }
 useEffect(()=>{
   if(!enVivo)return;
   const fin=Date.now()+3600000;
   let bloqueo:WakeLockSentinel|undefined,activo=true;
   const mantener=async()=>{
    if(!navigator.wakeLock||document.hidden||bloqueo&&!bloqueo.released)return;
    try{const lock=await navigator.wakeLock.request("screen");if(!activo)await lock.release();else bloqueo=lock}catch{}
   };
   void mantener();
   document.addEventListener("visibilitychange",mantener);
   const id=setInterval(()=>{const t=Math.max(0,Math.ceil((fin-Date.now())/1000));reloj(t);if(!t)cerrar()},1000);
   return ()=>{activo=false;clearInterval(id);document.removeEventListener("visibilitychange",mantener);void bloqueo?.release()};
 },[enVivo]);
 function contar(){if(!reparto)total([...pares.current.values()].filter(p=>p.connectionState==="connected").length)}
 async function responder(sesion:string,{cliente,oferta}:Participante,signal:AbortSignal){
  if(!oferta||!medio.current||signal.aborted)return;
  const pc=await conexion();
  if(signal.aborted){pc.close();return}
  pares.current.get(cliente)?.close();pares.current.set(cliente,pc);
  // Si se cortó del todo, el alumno arma otra conexión solo.
  pc.onconnectionstatechange=()=>{if(["failed","closed"].includes(pc.connectionState)&&pares.current.get(cliente)===pc){pc.close();pares.current.delete(cliente)}contar()};
  try{
    await pc.setRemoteDescription({type:"offer",sdp:oferta});
    for(const t of medio.current.getTracks()){
      const sender=pc.addTrack(t,medio.current);
      if(t.kind==="video"){const p=sender.getParameters();if(p.encodings?.length){p.encodings[0].maxBitrate=850000;await sender.setParameters(p).catch(()=>{})}}
    }
    const respuesta=await descripcion(pc,await pc.createAnswer());
    await enviar({op:"respuesta",sesion,cliente,respuesta},signal);
  }catch{pc.close();if(pares.current.get(cliente)===pc)pares.current.delete(cliente);if(!signal.aborted)await enviar({op:"expulsar",sesion,cliente},signal)}
 }
 /** Con reparto: mantiene una sola conexión publicada y la rehace si se corta. */
 async function publicar(sesion:string,signal:AbortSignal){
  let fallas=0;
  while(!signal.aborted&&medio.current){
   const pc=await conexion(),corte=new AbortController(),cortar=()=>corte.abort();
   signal.addEventListener("abort",cortar,{once:true});
   let espera=setTimeout(cortar,20000);
   try{
    if(signal.aborted)return;
    pares.current.set("reparto",pc);
    const pistas=medio.current.getTracks().map(t=>({nombre:t.kind,via:pc.addTransceiver(t,{direction:"sendonly",streams:[medio.current!],...(t.kind==="video"&&{sendEncodings:[{rid:"a",maxBitrate:900000},{rid:"b",maxBitrate:250000,scaleResolutionDownBy:2}]})})}));
    const conectada=new Promise<void>(resolve=>{
     corte.signal.addEventListener("abort",()=>resolve(),{once:true});
     pc.onconnectionstatechange=()=>{
      if(pc.connectionState==="connected"){clearTimeout(espera);resolve()}
      if(pc.connectionState==="disconnected"){clearTimeout(espera);espera=setTimeout(cortar,5000)}
      if(["failed","closed"].includes(pc.connectionState))cortar();
     };
    });
    const oferta=await descripcion(pc,await pc.createOffer());
    const r=await enviar({op:"publicar",sesion,oferta,pistas:pistas.map(p=>({mid:p.via.mid!,nombre:p.nombre}))},corte.signal);
    await pc.setRemoteDescription({type:"answer",sdp:r.respuesta!});
    await conectada;
    if(!corte.signal.aborted){
     await enviar({op:"alaire",sesion,emision:r.emision!},corte.signal);
     fallas=0;
     if(!corte.signal.aborted)await new Promise<void>(resolve=>corte.signal.addEventListener("abort",()=>resolve(),{once:true}));
    }
   }catch(e){
    // El otro ciclo se entera de que la clase terminó o de que no hay permiso.
    if(e instanceof ClaseTerminada||e instanceof Rechazada)return;
   }finally{
    clearTimeout(espera);signal.removeEventListener("abort",cortar);pc.close();
    if(pares.current.get("reparto")===pc)pares.current.delete("reparto");
   }
   if(!signal.aborted)await dormir(Math.min(1000*++fallas,4000),signal);
  }
 }
 async function iniciar(){
  if(!academia||!curso||!medio.current||ocupado||sala.current)return;
  const turno=contador.current;
  let estaSala="";
  busy(true);setError("");
  try{
    const {sesion}=await enviar({op:"iniciar",curso,academia,titulo:titulo.trim()||"Clase en vivo",...(programada&&{programada:programada.id})});
    if(turno!==contador.current){await enviar({op:"fin",sesion});return}
    guardarSala(sesion);estaSala=sesion;sala.current=sesion;reloj(3600);emitir(true);busy(false);avisarReplay("");
    if(quiereGrabar&&medio.current){
      marcarGrabando(true);
      void Grabador.iniciar(sesion,medio.current).then(
        g=>{if(sala.current===sesion)grabador.current=g;else g.abandonar()},
        ()=>{if(sala.current===sesion){marcarGrabando(false);setError("La clase está en vivo, pero no pudimos empezar a grabarla. No va a tener replay.")}});
    }
    const c=new AbortController();control.current=c;
    if(reparto)void publicar(sesion,c.signal);
    let fallas=0;
    const ausentes=new Map<string,number>();
    while(!c.signal.aborted){
      try{
        const {lista,viendo}=await enviar({op:"esperar",sesion},c.signal);
        if(c.signal.aborted)break;
        fallas=0;avisarSenal(false);
        if(reparto){total(viendo??0);continue}
        // Quien sigue viendo pero no figura (el servidor se reinició) tiene tiempo de volver a anotarse.
        for(const {cliente} of lista)ausentes.delete(cliente);
        for(const [id,pc] of pares.current)if(!lista.some(p=>p.cliente===id)){
          const desde=ausentes.get(id)??Date.now();ausentes.set(id,desde);
          if(pc.connectionState!=="connected"||Date.now()-desde>180000){pc.close();pares.current.delete(id);ausentes.delete(id)}
        }
        contar();await Promise.all(lista.map(p=>responder(sesion,p,c.signal)));
      }catch(e){
        if(c.signal.aborted)break;
        if(e instanceof ClaseTerminada||e instanceof Rechazada)throw e;
        // El video va directo a cada alumno: la clase sigue aunque el servidor no conteste.
        if(++fallas>1)avisarSenal(true);
        await dormir(Math.min(1000*fallas,4000),c.signal);
      }
    }
  }catch(e){if(estaSala?sala.current===estaSala:turno===contador.current){if(sala.current)cerrar();busy(false);setError(e instanceof Error?e.message:"Revisá tu conexión.")}}
 }
 return <div className="liveStudio">
  <div className="liveCamera">
   <video ref={video} muted autoPlay playsInline style={{transform:frontal?"scaleX(-1)":undefined}}/>
   <span className={enVivo?"on":""}>{enVivo?"● EN VIVO · "+viendo+" en sala · "+Math.floor(restante/60)+":"+String(restante%60).padStart(2,"0"):"Vista privada"}</span>
   {!listo&&<div className="liveOpen"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="2" y="5" width="14" height="14" rx="3"/><path d="M16 10l6-4v12l-6-4z"/></svg><button type="button" disabled={ocupado} onClick={()=>camara()}>{ocupado?"Preparando…":"Activar cámara y micrófono"}</button></div>}
   {listo&&<div className="liveButtons"><button type="button" aria-pressed={!audio} onClick={()=>{medio.current?.getAudioTracks().forEach(t=>t.enabled=!audio);sonido(!audio)}}>{audio?"Silenciar":"Activar audio"}</button>
     {camaras.length>1&&!grabando&&<button disabled={ocupado} type="button" onClick={()=>camara(camaras[(camaras.findIndex(d=>d.deviceId===fuente)+1)%camaras.length].deviceId)}>Girar cámara</button>}</div>}
  </div>
  <div className="liveForm">
   {listo&&<label>{audio?"Micrófono":"Micrófono apagado"} <meter min="0" max="1" ref={medidor} aria-label="Nivel de sonido"/></label>}
   {error&&<p role="alert">{error}</p>}
   {sinSenal&&<p role="alert">Tu conexión está fallando. No cierres esta pantalla: la clase sigue y se reconecta sola.</p>}
   {sinCamara&&enVivo&&<p role="alert">Se apagó tu cámara. <button type="button" disabled={ocupado} onClick={()=>camara()}>Volver a prenderla</button></p>}
   {fin&&<p role="status">Tu transmisión se detuvo.</p>}
   {replay==="subiendo"&&<p role="status">Guardando el replay… No cierres esta pantalla.</p>}
   {replay==="listo"&&<p role="status">El replay se está procesando. Va a aparecer solo en el curso.</p>}
   {replay==="error"&&<p role="alert">No pudimos guardar el replay de esta clase.</p>}
   {!academia&&<p>Esta prueba queda en tu dispositivo. Nadie puede verte ni escucharte.</p>}
   {academia&&!enVivo&&<>{programada?<strong>{programada.titulo}</strong>:<><label>Curso<select value={curso} onChange={e=>setCurso(e.target.value)}>{cursos.map(c=><option key={c.id} value={c.id}>{c.titulo}</option>)}</select></label>
   <label>Tema de hoy<input maxLength={90} placeholder="Ej. Degradado paso a paso" value={titulo} onChange={e=>setTitulo(e.target.value)}/></label></>}
   {grabacion&&<label className="grabar"><input type="checkbox" checked={quiereGrabar} onChange={e=>elegirGrabar(e.target.checked&&Grabador.disponible())}/> Grabar la clase y dejar el replay en el curso</label>}
   <p>Hasta {cupos} alumnos del curso · 60 min · {quiereGrabar?"Se graba tu cámara y tu micrófono, no el chat ni a los alumnos. Vas a usar más datos y no vas a poder cambiar de cámara durante la clase. ":"Sin grabación. "}{!reparto&&"La conexión directa puede mostrar tu dirección IP a los asistentes. "}Usá una red estable y pedí permiso antes de mostrar a otra persona.</p>
   <button className="goLive" onClick={iniciar} disabled={ocupado||!listo||!curso||!!titulo.trim()&&titulo.trim().length<3}>{ocupado?"Preparando…":"Empezar clase en vivo"}</button></>}
   {enVivo&&<><strong>{titulo||"Clase en vivo"}{grabando&&" · Grabando"}</strong><p>Los alumnos entran desde Aprender. El reloj indica cuánto tiempo queda. Dejá abierta esta pantalla y evitá bloquear el celular.</p>
   <Chat sesion={idSala} docente/>{confirmar?<><button className="endLive" onClick={cerrar}>Sí, finalizar para todos</button><button onClick={()=>preguntar(false)}>Seguir transmitiendo</button></>:<button className="endLive" onClick={()=>preguntar(true)}>Finalizar clase</button>}</>}
   {listo&&!enVivo&&<button onClick={cerrar}>Apagar cámara y micrófono</button>}
   {listo&&camaras.length>0&&<label>Cámara o fuente de video<select value={fuente} disabled={ocupado||grabando} onChange={e=>camara(e.target.value)}>{camaras.map((c,i)=><option key={c.deviceId} value={c.deviceId}>{c.label||"Cámara "+(i+1)}</option>)}</select></label>}
   <details><summary>Usar OBS desde la computadora</summary><p>En OBS, iniciá la cámara virtual antes de activar la vista previa. Elegí OBS Virtual Camera como fuente y verificá el sonido. El audio viene del micrófono del navegador.</p></details>
  </div>
 </div>
}

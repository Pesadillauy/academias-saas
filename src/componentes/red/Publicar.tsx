/* eslint-disable @next/next/no-img-element -- vistas previas de archivos locales */
"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { descartarFotos, limiteVideo, prepararVideo, publicarMedio, publicarTrabajo, subirFotoExtra, type Resultado } from "@/acciones/publicar";
import { achicarFoto, subirVideo } from "@/componentes/red/archivos";
import { Camara } from "@/componentes/red/Camara";
import { SelectorMusica } from "@/componentes/red/Musica";
import { CamposReceta } from "@/componentes/trabajo/CamposReceta";
import { SugerirPersonas } from "@/componentes/trabajo/SugerirPersonas";
import { Avatar } from "@/componentes/ui/Avatar";
import { PERSONAS } from "@/dominio/cuidado";
import { Icono } from "@/componentes/ui/Icono";
import { guiaReceta, normalizarReceta, recetaVacia, resumenReceta, type GuiaReceta, type Receta } from "@/dominio/receta";
import { buscarPista } from "@/lib/pistas";
import { conBase } from "@/lib/rutas";

export type Formato = "trabajo" | "historia" | "toma";
const FORMATOS: { id: Formato; nombre: string; ayuda: string; boton: string }[] = [
  { id: "trabajo", nombre: "Trabajo", ayuda: "Hasta 10 fotos que quedan en tu perfil: el antes, el proceso y el después.", boton: "Publicar trabajo" },
  { id: "historia", nombre: "Historia", ayuda: "Una foto o un video que se ve durante 24 horas.", boton: "Publicar historia" },
  { id: "toma", nombre: "Toma", ayuda: "Un video corto de tu técnica.", boton: "Publicar toma" },
];
const VACIO = { texto: "", rubro: "", musica: "", lugar: "", enlace: "", etiqueta: "", publico: "comunidad", personas: "" };
const MAX_FOTOS = 10;
interface Medio { archivo: File; vista: string }
const mb = (n: number) => Math.floor(n / 1048576);

/** Editor único para trabajos, historias y tomas. `abrir` llega de ?publicar= en la URL. */
export function Publicar({ nombre, foto, rubros, rubro = "", extras, abrir, repetir, barra = true, desafio }: {
  nombre: string; foto?: string | null; rubros: { slug: string; nombre: string; guia?: GuiaReceta }[]; rubro?: string;
  /** Música y lugar en los trabajos: necesitan la migración 0014. */
  extras: boolean; abrir?: string; barra?: boolean;
  /** Receta de otro trabajo con la que se empieza. */
  repetir?: { id: string; nombre: string; rubro: string; receta: Receta };
  /** Lo que se publique queda participando de este desafío: solo trabajos. */
  desafio?: string;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const selector = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const path = usePathname();
  const [formato, setFormato] = useState<Formato>("trabajo");
  const [medios, setMedios] = useState<Medio[]>([]);
  const [viendo, setViendo] = useState(0);
  const [d, setD] = useState({ ...VACIO, rubro });
  const [permiso, setPermiso] = useState(false);
  const [panel, setPanel] = useState<"" | "receta" | "musica" | "lugar" | "enlace">("");
  const [receta, setReceta] = useState<Receta>(recetaVacia);
  const [base, setBase] = useState<{ id: string; nombre: string } | null>(null);
  const [estado, setEstado] = useState<"" | "abriendo" | "enviando">("");
  const [avance, setAvance] = useState(0);
  const [error, setError] = useState("");
  const [listo, setListo] = useState("");
  const [encima, setEncima] = useState(false);
  /** "directa": se abrió sin pasar por el editor, así que al cerrarla se cierra todo. */
  const [camara, setCamara] = useState<"" | "directa" | "editor">("");
  const [lugares, setLugares] = useState<string[]>([]);

  const cambiar = (k: keyof typeof VACIO) => (v: string) => setD((x) => ({ ...x, [k]: v }));
  const { archivo = null, vista = "" } = medios[Math.min(viendo, medios.length - 1)] ?? {};
  const video = archivo?.type.startsWith("video/") ?? false;
  const actual = FORMATOS.find((f) => f.id === formato)!;
  // Al refrescar la página llega otra copia de la misma receta: lo ya editado no se pisa.
  const [tomada, setTomada] = useState<string>();
  if (repetir?.id !== tomada) {
    setTomada(repetir?.id);
    if (repetir) {
      setReceta(repetir.receta);
      setBase({ id: repetir.id, nombre: repetir.nombre });
      setD((x) => ({ ...x, rubro: repetir.rubro || x.rubro }));
    }
  }
  const lista = normalizarReceta(receta);
  const conExtras = formato !== "trabajo" || extras;

  const enUso = useRef<Medio[]>([]);
  useEffect(() => {
    enUso.current.filter((m) => !medios.includes(m)).forEach((m) => URL.revokeObjectURL(m.vista));
    enUso.current = medios;
  }, [medios]);
  useEffect(() => () => enUso.current.forEach((m) => URL.revokeObjectURL(m.vista)), []);
  const conArchivo = useRef(false);
  useEffect(() => { conArchivo.current = !!archivo; }, [archivo]);
  useEffect(() => {
    if (!abrir || dialogo.current?.open) return;
    setFormato(!desafio && (abrir === "historia" || abrir === "toma") ? abrir : "trabajo");
    dialogo.current?.showModal();
    if (abrir === "historia" && !desafio && !conArchivo.current) setCamara("directa");
  }, [abrir, desafio]);
  useEffect(() => {
    if (panel !== "lugar" || d.lugar.trim().length < 2) return;
    const corte = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(conBase("/api/places/autocomplete?q=" + encodeURIComponent(d.lugar)), { signal: corte.signal });
        if (r.ok) setLugares(await r.json());
      } catch {}
    }, 300);
    return () => { corte.abort(); clearTimeout(t); };
  }, [d.lugar, panel]);

  function mostrar(f: Formato, elegir = false) {
    setFormato(f);
    setError("");
    setListo("");
    dialogo.current?.showModal();
    if (!elegir || archivo) return;
    if (f === "historia") setCamara("directa");
    else selector.current?.click();
  }
  function cerrarCamara() {
    if (camara === "directa") dialogo.current?.close();
    else setCamara("");
  }
  function otra() {
    limpiar();
    setListo("");
    if (formato === "historia") setCamara("directa");
  }
  function alCerrar() {
    setCamara("");
    if (abrir) router.replace(path, { scroll: false });
    if (listo) { setListo(""); limpiar(); }
  }
  function limpiar() {
    setMedios([]); setViendo(0); setD({ ...VACIO, rubro }); setPermiso(false); setPanel(""); setReceta(recetaVacia()); setBase(null); setAvance(0); setError("");
  }

  /** En un trabajo las fotos se suman; en el resto, lo nuevo reemplaza a lo anterior. */
  function poner(f: File, sumar = false) {
    const m = { archivo: f, vista: URL.createObjectURL(f) };
    setMedios((x) => (sumar ? [...x, m].slice(0, MAX_FOTOS) : [m]));
    setViendo((n) => (sumar && medios.length ? n + 1000 : 0));
  }
  async function recibirVarios(lista: FileList | null) {
    const elegidos = [...(lista ?? [])];
    if (formato !== "trabajo") return recibir(elegidos[0]);
    if (medios.length + elegidos.length > MAX_FOTOS) setError(`Entran hasta ${MAX_FOTOS} fotos: sumamos las primeras.`);
    for (const f of elegidos.slice(0, MAX_FOTOS - (video ? 0 : medios.length))) await recibir(f);
  }
  function quitarFoto(n: number) {
    setMedios((x) => x.filter((_, i) => i !== n));
    setViendo(Math.max(0, n - 1));
  }

  async function recibir(f?: File | null) {
    if (!f) return;
    setCamara("");
    setError("");
    setEstado("abriendo");
    try {
      if (f.type.startsWith("video/")) {
        if (desafio) return setError("Al desafío se presentan fotos.");
        const max = await limiteVideo();
        if (!["video/mp4", "video/webm", "video/quicktime"].includes(f.type)) return setError("Ese formato de video no se puede usar. Elegí un MP4, MOV o WebM.");
        if (f.size > max) return setError(`Ese video pesa ${Math.ceil(f.size / 1048576)} MB y el máximo es ${mb(max)} MB. Recortalo y volvé a elegirlo.`);
        if (formato === "trabajo") setFormato("toma");
        poner(f);
      } else {
        const chica = await achicarFoto(f);
        if (formato === "toma") setFormato("trabajo");
        poner(chica, formato !== "historia" && !video);
      }
    } catch {
      setError("No pudimos abrir ese archivo. Probá con una foto JPG, PNG o WebP.");
    } finally {
      setEstado("");
    }
  }
  function elegirFormato(f: Formato) {
    setFormato(f);
    setError("");
    // La foto no sirve para una toma ni el video para un trabajo.
    if ((f === "toma" && archivo && !video) || (f === "trabajo" && video)) setMedios([]);
    if (f === "historia") setMedios((x) => x.slice(0, 1));
    if (f === "historia" && !archivo) setCamara("editor");
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!archivo) return setError(formato === "toma" ? "Falta elegir el video." : "Falta elegir la foto.");
    if (formato === "trabajo" && rubros.length && !d.rubro) return setError("Elegí el rubro, así lo encuentra quien trabaja en lo mismo.");
    if (!d.personas) return setError(video ? "Elegí quién aparece en el video." : "Elegí quién aparece en la foto.");
    setError("");
    setEstado("enviando");
    const id = crypto.randomUUID();
    let extras = 0;
    try {
      const f = new FormData();
      Object.entries(d).forEach(([k, v]) => { if (conExtras || (k !== "musica" && k !== "lugar")) f.set(k, v); });
      f.set("tipo", formato);
      if (permiso) f.set("permiso", "1");
      if (video) {
        const sitio = await prepararVideo(archivo.type);
        if (sitio.error !== undefined) return setError(sitio.error);
        if (!await subirVideo(sitio.url, archivo, setAvance)) return setError("Se cortó la subida del video. Revisá tu conexión y probá de nuevo.");
        f.set("ruta", sitio.ruta);
      } else if (formato === "trabajo") {
        // Cada foto viaja por separado: juntas superarían el límite de un envío.
        for (const [i, m] of medios.slice(1).entries()) {
          setAvance(i + 1);
          const extra = new FormData();
          extra.set("id", id);
          extra.set("numero", String(i + 2));
          extra.set("archivo", m.archivo);
          const sitio = await subirFotoExtra(extra);
          if (sitio.error !== undefined) { if (extras) void descartarFotos(id, extras + 1); return setError(sitio.error); }
          extras++;
        }
        f.set("id", id);
        if (lista) f.set("receta", JSON.stringify(lista));
        if (lista && base) f.set("basado_en", base.id);
        f.set("fotos", String(medios.length));
        if (desafio) f.set("desafio", desafio);
        f.set("archivo", medios[0].archivo);
      } else f.set("archivo", archivo);
      const r: Resultado = await (formato === "trabajo" ? publicarTrabajo(f) : publicarMedio(f));
      if (r.error !== undefined) { if (extras) void descartarFotos(id, extras + 1); return setError(r.error); }
      setListo(r.ok);
      router.refresh();
    } catch {
      setError("No pudimos publicar. Revisá tu conexión y probá de nuevo.");
    } finally {
      setEstado("");
    }
  }

  const pista = buscarPista(d.musica);
  return (
    <>
      {barra && (
        <div className="componer">
          <button type="button" className="componer-texto" onClick={() => mostrar("trabajo")}><Avatar nombre={nombre} foto={foto} t={42} /><span>¿Qué hiciste hoy?</span></button>
          <div>
            <button type="button" onClick={() => mostrar("trabajo", true)}><Icono n="foto" />Foto</button>
            <button type="button" onClick={() => mostrar("toma", true)}><Icono n="video" />Video</button>
            <button type="button" onClick={() => mostrar("historia", true)}><Icono n="historia" />Historia</button>
          </div>
        </div>
      )}
      <dialog ref={dialogo} className="editor" aria-label="Publicar" onClose={alCerrar} onClick={(e) => { if (e.target === dialogo.current && !archivo && !d.texto) dialogo.current?.close(); }}>
        <div className="editor-caja">
          <header><h2>{listo ? "Publicado" : "Publicar"}</h2><button type="button" aria-label="Cerrar" onClick={() => dialogo.current?.close()}><Icono n="cerrar" /></button></header>
          {listo ? (
            <div className="editor-listo" role="status">
              {vista && (video ? <video src={vista} muted playsInline /> : <img src={vista} alt="" />)}
              <p>{listo}</p>
              <div><button type="button" className="boton" onClick={() => dialogo.current?.close()}>{desafio ? "Ver el desafío" : "Ver la comunidad"}</button>{!desafio && <button type="button" className="boton-2" onClick={otra}>Publicar otra</button>}</div>
            </div>
          ) : (
            <form onSubmit={enviar}>
              <div className="editor-foto">
                {!desafio && <div className="formatos" role="group" aria-label="Formato">
                  {FORMATOS.map((f) => <button key={f.id} type="button" aria-pressed={formato === f.id} onClick={() => elegirFormato(f.id)}>{f.nombre}</button>)}
                </div>}
                <p className="ayuda">{actual.ayuda}</p>
                <label className={"lienzo" + (formato === "trabajo" ? "" : " vertical") + (encima ? " encima" : "")}
                  onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)}
                  onDrop={(e) => { e.preventDefault(); setEncima(false); void recibirVarios(e.dataTransfer.files); }}>
                  <input ref={selector} type="file" multiple={formato === "trabajo"} className="sr-only" aria-label="Elegir archivo"
                    accept={formato === "toma" ? "video/mp4,video/webm,video/quicktime" : formato === "historia" ? "image/*,video/mp4,video/webm,video/quicktime" : "image/*"}
                    onChange={(e) => { void recibirVarios(e.target.files).finally(() => { if (selector.current) selector.current.value = ""; }); }} />
                  {vista && (video
                    ? <video key={vista} src={vista} autoPlay loop muted playsInline />
                    : <img src={vista} alt="Vista previa" />)}
                  {!vista && (
                    <span className="elegir"><Icono n={formato === "toma" ? "video" : "foto"} t={34} /><strong>{estado === "abriendo" ? "Abriendo…" : formato === "toma" ? "Elegí un video" : formato === "historia" ? "Elegí una foto o un video" : "Elegí una foto"}</strong><small>Tocá para abrir tu galería</small></span>
                  )}
                  {vista && conExtras && (pista || d.lugar || (formato !== "trabajo" && (d.texto || d.enlace))) && (
                    <span className="encimado">
                      {formato !== "trabajo" && d.texto && <b>{d.texto}</b>}
                      {pista && <i><Icono n="musica" t={14} />{pista.titulo}</i>}
                      {d.lugar && <i><Icono n="lugar" t={14} />{d.lugar}</i>}
                      {formato !== "trabajo" && d.enlace && <i><Icono n="enlace" t={14} />{d.etiqueta || "Ver enlace"}</i>}
                    </span>
                  )}
                </label>
                {formato === "trabajo" && medios.length > 0 && !video && (
                  <ul className="tiritas" aria-label="Fotos del trabajo">
                    {medios.map((m, i) => (
                      <li key={m.vista} data-actual={m.archivo === archivo || undefined}>
                        <button type="button" aria-label={`Ver foto ${i + 1}`} onClick={() => setViendo(i)}><img src={m.vista} alt="" /></button>
                        <button type="button" className="quitar-foto" aria-label={`Quitar foto ${i + 1}`} onClick={() => quitarFoto(i)}><Icono n="cerrar" t={12} /></button>
                      </li>
                    ))}
                    {medios.length < MAX_FOTOS && <li><button type="button" className="otra" aria-label="Sumar fotos" onClick={() => selector.current?.click()}><Icono n="mas" t={22} /></button></li>}
                  </ul>
                )}
                <div className="origen">
                  <button type="button" className="boton-2" onClick={() => setCamara("editor")}><Icono n="foto" />{!vista ? "Abrir la cámara" : formato === "trabajo" ? "Sacar otra" : "Volver a la cámara"}</button>
                  <button type="button" className="boton-2" onClick={() => selector.current?.click()}><Icono n="galeria" />Galería</button>
                </div>
              </div>
              <div className="editor-datos">
                <label className="rotulo">Contá tu trabajo
                  <textarea value={d.texto} onChange={(e) => cambiar("texto")(e.target.value)} required maxLength={formato === "trabajo" ? 800 : 140} rows={formato === "trabajo" ? 4 : 2} placeholder={formato === "trabajo" ? "Técnica, productos, tiempo… ¿querés algún consejo?" : "¿Qué técnica estás mostrando?"} />
                  {formato === "trabajo" && <SugerirPersonas texto={d.texto} elegir={cambiar("texto")} />}
                </label>
                {formato === "trabajo" && rubros.length > 0 && (
                  <fieldset><legend>Rubro</legend><div className="fichas">
                    {rubros.map((r) => <button key={r.slug} type="button" aria-pressed={d.rubro === r.slug} onClick={() => cambiar("rubro")(d.rubro === r.slug ? "" : r.slug)}>{r.nombre}</button>)}
                  </div></fieldset>
                )}
                {conExtras && (
                  <div className="agregados">
                    {formato === "trabajo" && <>
                      <Agregado icono="receta" titulo="Receta" valor={lista ? resumenReceta(lista) : ""} abierto={panel === "receta"} alternar={() => setPanel(panel === "receta" ? "" : "receta")} quitar={() => { setReceta(recetaVacia()); setBase(null); }} />
                      {base && lista && <p className="receta-base">Con la receta de {base.nombre}. Cambiá lo que hayas hecho distinto.</p>}
                      {panel === "receta" && <div className="panel"><CamposReceta valor={receta} cambiar={setReceta} guia={rubros.find((r) => r.slug === d.rubro)?.guia ?? guiaReceta(null)} /></div>}
                    </>}
                    <Agregado icono="musica" titulo="Música" valor={pista?.titulo} abierto={panel === "musica"} alternar={() => setPanel(panel === "musica" ? "" : "musica")} quitar={() => cambiar("musica")("")} />
                    {panel === "musica" && <SelectorMusica valor={d.musica} elegir={(v) => { cambiar("musica")(v); if (v) setPanel(""); }} />}
                    <Agregado icono="lugar" titulo="Lugar" valor={d.lugar} abierto={panel === "lugar"} alternar={() => setPanel(panel === "lugar" ? "" : "lugar")} quitar={() => cambiar("lugar")("")} />
                    {panel === "lugar" && <div className="panel"><input autoFocus maxLength={100} value={d.lugar} onChange={(e) => { setLugares([]); cambiar("lugar")(e.target.value); }} placeholder="Academia, salón o ciudad" aria-label="Lugar" />
                      {lugares.length > 0 && <div className="fichas">{lugares.map((x) => <button key={x} type="button" onClick={() => { cambiar("lugar")(x); setPanel(""); }}>{x}</button>)}</div>}</div>}
                    {formato !== "trabajo" && <>
                      <Agregado icono="enlace" titulo="Enlace" valor={d.etiqueta || d.enlace} abierto={panel === "enlace"} alternar={() => setPanel(panel === "enlace" ? "" : "enlace")} quitar={() => setD((x) => ({ ...x, enlace: "", etiqueta: "" }))} />
                      {panel === "enlace" && <div className="panel"><input autoFocus type="url" maxLength={500} value={d.enlace} onChange={(e) => cambiar("enlace")(e.target.value.trim())} placeholder="https://" aria-label="Dirección del enlace" /><input maxLength={48} value={d.etiqueta} onChange={(e) => cambiar("etiqueta")(e.target.value)} placeholder="Texto del botón, por ejemplo Reservar turno" aria-label="Texto del enlace" /></div>}
                    </>}
                  </div>
                )}
                {formato !== "trabajo" && <>
                  <fieldset><legend>Quién la ve</legend><div className="fichas">
                    {[["comunidad", "Toda la comunidad"], ["seguidores", "Solo mis seguidores"]].map(([k, t]) => <button key={k} type="button" aria-pressed={d.publico === k} onClick={() => cambiar("publico")(k)}>{t}</button>)}
                  </div></fieldset>
                </>}
                <fieldset><legend>¿Quién aparece?</legend><div className="fichas">
                  {PERSONAS.map(([k, t]) => <button key={k} type="button" aria-pressed={d.personas === k} onClick={() => { cambiar("personas")(k); setPermiso(false); setError(""); }}>{t}</button>)}
                </div></fieldset>
                {d.personas === "adulto" && <label className="permiso"><input type="checkbox" required checked={permiso} onChange={(e) => setPermiso(e.target.checked)} />Le pregunté y me dio permiso para publicarlo acá.</label>}
                {d.personas === "menor" && <>
                  <label className="permiso"><input type="checkbox" required checked={permiso} onChange={(e) => setPermiso(e.target.checked)} />Tengo la autorización escrita de su madre, padre o tutor, y no puse su nombre ni su escuela.</label>
                  <p className="menor-aviso">Lo revisamos antes de mostrarlo y no se muestra el lugar. Si podés, elegí una foto donde no se le vea la cara.</p>
                </>}
              </div>
              <footer>
                {error && <p role="alert">{error}</p>}
                {estado === "enviando" && video && <progress max={100} value={avance} aria-label="Avance de la subida" />}
                <button className="boton" disabled={!!estado}>{estado === "enviando" ? (video && avance < 100 ? `Subiendo ${avance} %` : medios.length > 1 && avance ? `Subiendo foto ${avance + 1} de ${medios.length}` : "Publicando…") : actual.boton}</button>
              </footer>
            </form>
          )}
        </div>
        {camara && <Camara permite={formato === "historia" ? "todo" : formato === "toma" ? "video" : "foto"} alCapturar={(f) => void recibir(f)} galeria={() => selector.current?.click()} cerrar={cerrarCamara} />}
      </dialog>
    </>
  );
}

function Agregado({ icono, titulo, valor, abierto, alternar, quitar }: { icono: "receta" | "musica" | "lugar" | "enlace"; titulo: string; valor?: string; abierto: boolean; alternar: () => void; quitar: () => void }) {
  return (
    <div className="agregado">
      <button type="button" aria-expanded={abierto} onClick={alternar}><Icono n={icono} /><span>{titulo}</span><em>{valor || "Agregar"}</em></button>
      {valor && <button type="button" className="quitar" aria-label={`Quitar ${titulo.toLowerCase()}`} onClick={quitar}><Icono n="cerrar" t={16} /></button>}
    </div>
  );
}

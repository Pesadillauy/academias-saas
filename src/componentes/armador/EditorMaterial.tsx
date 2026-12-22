"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { guardarMaterial, hacerLaminas, subirFotoPaso } from "@/acciones/armador";
import { achicarFoto } from "@/componentes/red/archivos";
import { AreaTexto, Boton, Campo, MensajeError } from "@/componentes/ui/basicos";
import { MAX_LISTA, MAX_PASOS, renglones, type Clase, type Recurso } from "@/dominio/armador";
import { conBase } from "@/lib/rutas";

const VACIA: Clase = { titulo: "", objetivo: "", pasos: [{ texto: "" }], materiales: [], errores: [], practica: "" };
const CORTE = { error: "Se cortó la conexión. Probá de nuevo." };

/** Pasos con foto y láminas de una clase. La primera vez las láminas se crean solas. */
export function EditorMaterial({ modulo, titulo, inicial, laminas }: { modulo: string; titulo: string; inicial: Clase | null; laminas: Recurso[] }) {
  const base = inicial ?? VACIA;
  const [pasos, setPasos] = useState(() => base.pasos.map((p, i) => ({ ...p, id: String(i) })));
  const [materiales, setMateriales] = useState(base.materiales.join("\n")), [errores, setErrores] = useState(base.errores.join("\n"));
  const [error, setError] = useState(""), [cambios, setCambios] = useState(false), [subiendo, setSubiendo] = useState("");
  const [trabajando, trabajar] = useTransition();
  const pedidas = useRef(false), faltan = !!inicial && !laminas.length;

  useEffect(() => {
    if (!faltan || pedidas.current) return;
    pedidas.current = true;
    trabajar(async () => { const r = await hacerLaminas(modulo).catch(() => CORTE); if ("error" in r) setError(r.error ?? CORTE.error); });
  }, [faltan, modulo]);

  const poner = (id: string, v: { texto?: string; foto?: string }) => { setCambios(true); setPasos((x) => x.map((p) => (p.id === id ? { ...p, ...v } : p))); };
  async function subir(id: string, archivo: File) {
    setError(""); setSubiendo(id);
    try {
      const fd = new FormData();
      fd.set("modulo_id", modulo); fd.set("foto", await achicarFoto(archivo, 1200));
      const r = await subirFotoPaso(fd);
      if ("url" in r && r.url) poner(id, { foto: r.url }); else setError(r.error ?? CORTE.error);
    } catch { setError("No pudimos abrir esa foto. Probá con otra."); }
    setSubiendo("");
  }
  const guardar = () => { setError(""); trabajar(async () => {
    const r = await guardarMaterial(modulo, { ...base, titulo, pasos: pasos.filter((p) => p.texto.trim()).map(({ texto, foto }) => ({ texto, foto })), materiales: renglones(materiales, MAX_LISTA), errores: renglones(errores, MAX_LISTA) }).catch(() => CORTE);
    if ("error" in r) setError(r.error ?? CORTE.error); else setCambios(false);
  }); };

  return (
    <div className="space-y-5">
      <div className="flex gap-3 overflow-x-auto pb-2" aria-live="polite">
        {laminas.map((l) => (
          <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="w-40 shrink-0 text-sm sm:w-48">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={conBase(l.url)} alt={`${l.titulo}: ${titulo}`} width={1080} height={1350} className="h-auto w-full rounded-lg border border-borde" />
            <span className="mt-1 block underline">{l.titulo}</span>
          </a>
        ))}
        {trabajando && <p className="grid w-40 shrink-0 place-items-center rounded-lg border border-dashed border-borde p-4 text-center text-sm text-suave">Creando las láminas…</p>}
      </div>
      <details open={!inicial}>
        <summary className="flex min-h-11 cursor-pointer items-center text-sm underline">{inicial ? "Cambiar los pasos o sumar fotos tuyas" : "Escribir los pasos de esta clase"}</summary>
        <div className="space-y-4 pt-2">
          <ol className="space-y-3">
            {pasos.map((p, i) => (
              <li key={p.id} className="flex items-start gap-3">
                <label className="relative grid size-20 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-borde text-center text-xs text-suave focus-within:outline focus-within:outline-2 focus-within:outline-electrico">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.foto ? <img src={p.foto} alt="" className="absolute inset-0 size-full object-cover" /> : subiendo === p.id ? "Subiendo…" : "Sumar foto"}
                  <input type="file" accept="image/*" className="sr-only" aria-label={`Foto del paso ${i + 1}`} disabled={!!subiendo || trabajando} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void subir(p.id, f); }} />
                </label>
                <div className="min-w-0 flex-1">
                  <AreaTexto value={p.texto} maxLength={200} aria-label={`Paso ${i + 1}`} className="min-h-20" onChange={(e) => poner(p.id, { texto: e.target.value })} />
                  <div className="flex gap-4 text-sm">
                    {p.foto && <button type="button" className="min-h-11 underline" onClick={() => poner(p.id, { foto: undefined })}>Quitar foto</button>}
                    {pasos.length > 1 && <button type="button" className="min-h-11 text-red-700 hover:underline" onClick={() => { setCambios(true); setPasos(pasos.filter((x) => x.id !== p.id)); }}>Borrar paso</button>}
                  </div>
                </div>
              </li>
            ))}
          </ol>
          {pasos.length < MAX_PASOS && <Boton type="button" variante="secundario" className="min-h-11" onClick={() => setPasos([...pasos, { id: crypto.randomUUID(), texto: "" }])}>Sumar paso</Boton>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Qué necesita tener" ayuda="Uno por renglón."><AreaTexto value={materiales} maxLength={1700} onChange={(e) => { setCambios(true); setMateriales(e.target.value); }} /></Campo>
            <Campo etiqueta="Errores comunes" ayuda="Uno por renglón."><AreaTexto value={errores} maxLength={1700} onChange={(e) => { setCambios(true); setErrores(e.target.value); }} /></Campo>
          </div>
          <Boton type="button" className="min-h-11" disabled={trabajando || !!subiendo || !cambios} onClick={guardar}>{trabajando ? "Guardando…" : "Guardar y rehacer láminas"}</Boton>
        </div>
      </details>
      <div role="alert" className="space-y-2">
        <MensajeError mensaje={error} />
        {error && faltan && !trabajando && <Boton type="button" variante="secundario" className="min-h-11" onClick={() => { setError(""); trabajar(async () => { const r = await hacerLaminas(modulo).catch(() => CORTE); if ("error" in r) setError(r.error ?? CORTE.error); }); }}>Crear las láminas</Boton>}
      </div>
    </div>
  );
}

/* eslint-disable @next/next/no-img-element -- vistas previas de archivos locales */
"use client";
import { useEffect, useRef, useState } from "react";
import { achicarFoto } from "@/componentes/red/archivos";
import { Icono } from "@/componentes/ui/Icono";
import { MAX_FOTOS_LOCAL } from "@/dominio/ficha-local";

interface Nueva { archivo: File; vista: string }

/** Fotos del local o de un producto: las guardadas viajan por su dirección ("foto_actual") y las nuevas como archivos ("foto"). */
export function FotosLocal({ guardadas, max = MAX_FOTOS_LOCAL, de = "del local" }: { guardadas: string[]; max?: number; de?: string }) {
  const [actuales, setActuales] = useState(guardadas);
  const [nuevas, setNuevas] = useState<Nueva[]>([]);
  const [aviso, setAviso] = useState("");
  const [cargando, setCargando] = useState(false);
  const envio = useRef<HTMLInputElement>(null), vistas = useRef<string[]>([]);
  const lugar = max - actuales.length - nuevas.length;

  useEffect(() => {
    const dt = new DataTransfer();
    nuevas.forEach((n) => dt.items.add(n.archivo));
    envio.current!.files = dt.files;
  }, [nuevas]);
  useEffect(() => () => vistas.current.forEach((v) => URL.revokeObjectURL(v)), []);

  async function sumar(lista: FileList | null) {
    if (!lista?.length) return;
    setCargando(true);
    setAviso(lista.length > lugar ? `Son hasta ${max} fotos.` : "");
    const listas: Nueva[] = [];
    for (const f of [...lista].slice(0, lugar)) {
      try {
        const archivo = await achicarFoto(f, 1400);
        if (archivo.size > 1_300_000) throw new Error("Pesada");
        const vista = URL.createObjectURL(archivo);
        vistas.current.push(vista);
        listas.push({ archivo, vista });
      } catch {
        setAviso("No pudimos abrir una de las fotos. Probá con otra, en JPG o PNG.");
      }
    }
    setNuevas((n) => [...n, ...listas]);
    setCargando(false);
  }

  return (
    <div className="fotos-local">
      {actuales.map((u) => (
        <div key={u}><img src={u} alt={`Foto guardada ${de}`} /><input type="hidden" name="foto_actual" value={u} /><button type="button" aria-label="Quitar foto" onClick={() => setActuales((a) => a.filter((x) => x !== u))}><Icono n="cerrar" t={16} /></button></div>
      ))}
      {nuevas.map((n) => (
        <div key={n.vista}><img src={n.vista} alt={`Foto nueva ${de}`} /><button type="button" aria-label="Quitar foto" onClick={() => setNuevas((l) => l.filter((x) => x !== n))}><Icono n="cerrar" t={16} /></button></div>
      ))}
      {lugar > 0 && (
        <label><Icono n="foto" />{cargando ? "Preparando…" : "Agregar fotos"}<input className="sr-only" type="file" multiple accept="image/*" disabled={cargando} onChange={(e) => { void sumar(e.target.files); e.target.value = ""; }} /></label>
      )}
      <input ref={envio} type="file" name="foto" multiple hidden tabIndex={-1} aria-hidden />
      {aviso && <p role="alert">{aviso}</p>}
    </div>
  );
}

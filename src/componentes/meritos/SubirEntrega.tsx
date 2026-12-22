"use client";
import Link from "@/componentes/ui/Enlace";
import { useState, useTransition } from "react";
import { crearEntrega } from "@/acciones/aula";
import { AreaTexto, Boton, MensajeError } from "@/componentes/ui/basicos";
import { crearClienteNavegador } from "@/lib/supabase/cliente";

/** Sube fotos/videos al bucket privado "entregas" (<uid>/<requisito>/<archivo>) y registra la entrega. */
export function SubirEntrega({ requisitoId, uid, ruta, tipos = ["image", "video"], maxArchivos = 5, maxMb = 200 }: {
  requisitoId: string; uid: string; ruta: string; tipos?: string[]; maxArchivos?: number; maxMb?: number;
}) {
  const [archivos, setArchivos] = useState<File[]>([]);
  const [comentario, setComentario] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [progreso, setProgreso] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const accept = tipos.map((t) => `${t}/*`).join(",");

  const elegir = (lista: FileList | null) => {
    setError(null);
    const fs = Array.from(lista ?? []).slice(0, maxArchivos);
    const grande = fs.find((f) => f.size > maxMb * 1024 * 1024);
    if (grande) return setError(`"${grande.name}" supera ${maxMb} MB`);
    setArchivos(fs);
  };

  const enviar = () =>
    iniciar(async () => {
      setError(null);
      const supabase = crearClienteNavegador();
      const subidos = [];
      for (const [i, f] of archivos.entries()) {
        setProgreso(`Subiendo ${i + 1} de ${archivos.length}…`);
        const limpio = f.name.normalize("NFD").replace(/[^\w.-]+/g, "_");
        const path = `${uid}/${requisitoId}/${Date.now()}_${limpio}`;
        const { error: e } = await supabase.storage.from("entregas").upload(path, f, { contentType: f.type });
        if (e) { setProgreso(null); return setError(`No se pudo subir ${f.name}: ${e.message}`); }
        subidos.push({ path, mime: f.type, bytes: f.size });
      }
      setProgreso(null);
      const r = await crearEntrega({ requisitoId, comentario, archivos: subidos, ruta });
      if (!r.ok) setError(r.error);
      else setArchivos([]);
    });

  return (
    <div className="space-y-3">
      <label className="block cursor-pointer rounded-xl border-2 border-dashed border-borde p-6 text-center text-sm hover:bg-stone-50">
        <input type="file" multiple accept={accept} className="hidden" onChange={(e) => elegir(e.target.files)} />
        {archivos.length ? `${archivos.length} archivo(s): ${archivos.map((a) => a.name).join(", ")}` : `Elegí hasta ${maxArchivos} fotos o videos de tu práctica`}
      </label>
      <AreaTexto placeholder="Contale al docente qué hiciste (opcional)" value={comentario} onChange={(e) => setComentario(e.target.value)} />
      <p className="text-sm text-suave">¿No tenés con quién practicar? <Link className="font-semibold text-electrico" href="/oportunidades/nueva?tipo=modelo">Buscá un modelo en tu zona</Link></p>
      <MensajeError mensaje={error} />
      <Boton disabled={!archivos.length || enviando} onClick={enviar}>{progreso ?? (enviando ? "Enviando…" : "Enviar a revisión")}</Boton>
    </div>
  );
}

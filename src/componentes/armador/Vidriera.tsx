"use client";
import { useState, useTransition } from "react";
import { crearPlaca, guardarPortada } from "@/acciones/armador";
import { achicarFoto } from "@/componentes/red/archivos";
import { Boton, MensajeError } from "@/componentes/ui/basicos";
import { conBase } from "@/lib/rutas";

/** Portada del curso y placa para redes. */
export function Vidriera({ curso, slug, portada, respaldo }: { curso: string; slug: string; portada: string | null; respaldo: string | null }) {
  const [error, setError] = useState(""), [placa, setPlaca] = useState(""), [guardando, guardar] = useTransition(), [creando, crear] = useTransition();
  const imagen = portada || respaldo;
  const subir = (archivo: File) => { setError(""); guardar(async () => {
    try {
      const fd = new FormData();
      fd.set("curso_id", curso); fd.set("foto", await achicarFoto(archivo));
      const r = await guardarPortada(fd);
      if ("error" in r) setError(r.error ?? ""); else setPlaca("");
    } catch { setError("No pudimos abrir esa foto. Probá con otra."); }
  }); };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {imagen && <img src={conBase(imagen)} alt="Portada del curso" className="aspect-[16/10] w-full max-w-64 rounded-lg object-cover" />}
        <div className="min-w-0 flex-1 basis-56 space-y-2 text-sm">
          <p className="text-suave">{portada ? "Esta es la foto que se ve en el catálogo." : "Por ahora se ve una foto general de tu rubro. Con un trabajo tuyo, el curso se elige mucho más fácil."}</p>
          <label className="inline-flex min-h-11 cursor-pointer items-center font-medium underline focus-within:outline focus-within:outline-2 focus-within:outline-electrico">{guardando ? "Subiendo…" : portada ? "Cambiar la portada" : "Subir una foto mía"}<input type="file" accept="image/*" className="sr-only" disabled={guardando} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) subir(f); }} /></label>
        </div>
      </div>
      <div className="space-y-3">
        <Boton type="button" variante="secundario" className="min-h-11" disabled={creando} onClick={() => { setError(""); crear(async () => { const r = await crearPlaca(curso).catch(() => ({ error: "Se cortó la conexión. Probá de nuevo." })); if ("imagen" in r && r.imagen) setPlaca(r.imagen); else setError(("error" in r && r.error) || "Probá de nuevo."); }); }}>{creando ? "Creando…" : placa ? "Rehacer la placa" : "Crear una placa para mis redes"}</Boton>
        {placa && (
          <div className="text-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={placa} alt="Placa del curso para compartir en redes" className="w-full max-w-64 rounded-lg border border-borde" />
            <a href={placa} download={`${slug}.jpg`} className="inline-flex min-h-11 items-center underline">Descargar</a>
          </div>
        )}
      </div>
      <div role="alert"><MensajeError mensaje={error} /></div>
    </div>
  );
}

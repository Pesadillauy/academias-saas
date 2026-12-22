"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MensajeError } from "@/componentes/ui/basicos";
import { Icono } from "@/componentes/ui/Icono";
import { MAX_ARCHIVOS, MAX_MB } from "@/dominio/mentoria";
import type { Archivo } from "@/lib/mentorias";
import { crearClienteNavegador } from "@/lib/supabase/cliente";

/** Fotos y videos de la reserva. El alumno suma o quita; el docente solo mira. */
export function Trabajo({ reserva, archivos, editar }: { reserva: string; archivos: Archivo[]; editar: boolean }) {
  const router = useRouter();
  const [estado, avisar] = useState<string | null>(null), [error, fallo] = useState<string | null>(null);
  const lugar = MAX_ARCHIVOS - archivos.length;

  async function subir(lista: FileList | null) {
    const nuevos = Array.from(lista ?? []).slice(0, lugar);
    if (!nuevos.length) return;
    fallo(null);
    const grande = nuevos.find((f) => f.size > MAX_MB * 1024 * 1024);
    if (grande) return fallo(`“${grande.name}” pesa más de ${MAX_MB} MB. Probá con uno más corto.`);
    const db = crearClienteNavegador();
    for (const [i, f] of nuevos.entries()) {
      avisar(`Subiendo ${i + 1} de ${nuevos.length}…`);
      const extension = f.name.split(".").at(-1)?.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
      const { error: e } = await db.storage.from("mentorias").upload(`${reserva}/${crypto.randomUUID()}.${extension}`, f, { contentType: f.type });
      if (e) { fallo("No pudimos subir ese archivo. Tiene que ser una foto o un video."); break; }
    }
    avisar(null);
    router.refresh();
  }
  async function quitar(ruta: string) {
    avisar("Quitando…");
    const { error: e } = await crearClienteNavegador().storage.from("mentorias").remove([ruta]);
    if (e) fallo("No pudimos quitarlo. Probá de nuevo.");
    avisar(null);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {archivos.length > 0 && (
        <ul className="mentoria-trabajo">
          {archivos.map((a) => (
            <li key={a.ruta}>
              {a.video ? <video src={a.url} controls playsInline preload="metadata" />
                // eslint-disable-next-line @next/next/no-img-element
                : <a href={a.url} target="_blank" rel="noreferrer"><img src={a.url} alt="Trabajo del alumno" /></a>}
              {editar && <button type="button" onClick={() => quitar(a.ruta)} disabled={!!estado} aria-label="Quitar"><Icono n="cerrar" t={18} /></button>}
            </li>
          ))}
        </ul>
      )}
      {editar && lugar > 0 && (
        <label className="mentoria-subir">
          <input type="file" multiple accept="image/*,video/mp4,video/quicktime,video/webm" className="sr-only" disabled={!!estado} onChange={(e) => { void subir(e.target.files); e.target.value = ""; }} />
          <Icono n="galeria" t={24} /><span>{estado ?? (archivos.length ? "Sumar otra foto o video" : "Subí fotos o un video de tu trabajo")}</span>
          <small>Hasta {MAX_ARCHIVOS} archivos de {MAX_MB} MB. Solo los ven vos y tu docente.</small>
        </label>
      )}
      <MensajeError mensaje={error} />
    </div>
  );
}

"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SubidaPorPartes, pedirSubida } from "@/componentes/video/subida";
import { conBase } from "@/lib/rutas";

const RUTA = conBase("/api/video/subida");

/** Sube el archivo directo al proveedor de video y lo asocia al módulo. */
export function SubirVideo({ modulo, tiene }: { modulo: string; tiene: boolean }) {
  const router = useRouter();
  const [avance, setAvance] = useState<number | null>(null);
  const [error, setError] = useState("");
  async function subir(archivo: File) {
    setError("");
    setAvance(0);
    let video = "";
    try {
      const abierta = await pedirSubida(RUTA, { op: "modulo", modulo });
      video = abierta.video;
      const subida = new SubidaPorPartes(abierta.url, (n) => setAvance(Math.round((n / archivo.size) * 100)));
      subida.agregar(archivo);
      await subida.terminar();
      await pedirSubida(RUTA, { op: "listo", video, modulo });
      router.refresh();
    } catch (e) {
      if (video) void pedirSubida(RUTA, { op: "fallo", video }).catch(() => {});
      setError(e instanceof Error ? e.message : "No pudimos subir el video.");
    }
    setAvance(null);
  }
  return (
    <div className="space-y-1 text-sm">
      <label className="inline-flex min-h-11 cursor-pointer items-center underline">
        {avance === null ? (tiene ? "Cambiar video" : "Subir video") : `Subiendo… ${avance} %. No cierres esta pantalla.`}
        <input type="file" accept="video/*" className="sr-only" disabled={avance !== null} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void subir(f); }} />
      </label>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </div>
  );
}

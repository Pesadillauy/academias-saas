"use client";
import { useState } from "react";
import { ProveedorTema, type Tema } from "@/componentes/tema/ProveedorTema";
import { Campo, Input } from "@/componentes/ui/basicos";

/** Selectores de color con vista previa en vivo del tema de la academia. */
export function EditorColores({ inicial, nombre }: { inicial: Tema; nombre: string }) {
  const [tema, setTema] = useState<Tema>({ primario: "#1c1917", secundario: "#d97706", acento: "#059669", ...inicial });
  const campo = (clave: "primario" | "secundario" | "acento", etiqueta: string) => (
    <Campo etiqueta={etiqueta}>
      <div className="flex items-center gap-2">
        <input type="color" name={clave} value={tema[clave]} onChange={(e) => setTema({ ...tema, [clave]: e.target.value })} className="h-9 w-12 cursor-pointer rounded border border-borde" />
        <Input value={tema[clave]} readOnly className="font-mono" />
      </div>
    </Campo>
  );
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        {campo("primario", "Color primario")}
        {campo("secundario", "Color secundario")}
        {campo("acento", "Color de acento")}
      </div>
      <ProveedorTema tema={tema}>
        <div className="overflow-hidden rounded-xl border border-borde">
          <div className="bg-primario p-6 text-white">
            <p className="text-xs uppercase tracking-widest opacity-70">Vista previa</p>
            <p className="mt-1 text-xl font-semibold">{nombre}</p>
          </div>
          <div className="space-y-3 bg-white p-6">
            <span className="inline-block rounded-full bg-secundario px-3 py-1 text-xs font-medium text-white">Destacado</span>
            <p className="text-sm text-suave">Así se ven los botones y etiquetas de tu academia.</p>
            <div className="flex gap-2">
              <span className="rounded-lg bg-primario px-4 py-2 text-sm text-white">Inscribirme</span>
              <span className="rounded-lg bg-acento px-4 py-2 text-sm text-white">Aprobado</span>
            </div>
          </div>
        </div>
      </ProveedorTema>
    </div>
  );
}

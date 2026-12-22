"use client";
import Link from "@/componentes/ui/Enlace";
import { startTransition, useActionState } from "react";
import { anotarse } from "@/acciones/oportunidades";
import { AreaTexto, Campo, MensajeError } from "@/componentes/ui/basicos";

export function Anotarse({ id, modelo, curriculum }: { id: string; modelo: boolean; curriculum?: boolean }) {
  const [estado, enviar, enviando] = useActionState(anotarse, {});
  return (
    <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => enviar(f)); }}>
      <input type="hidden" name="id" value={id} />
      <Campo etiqueta="Mensaje (opcional)"><AreaTexto name="mensaje" maxLength={400} placeholder={modelo ? "Contá cómo es tu pelo, tus uñas o tu piel, y qué días podés." : "Contá tu experiencia y qué días podés."} /></Campo>
      {!modelo && (curriculum
        ? <label className="permiso"><input type="checkbox" name="curriculum" defaultChecked /><span>Adjuntar mi currículum</span></label>
        : <p className="text-sm text-suave">También podés sumar tu currículum: se arma solo con lo que ya hiciste. <Link className="font-semibold text-electrico" href="/perfil/editar/curriculum">Armar mi currículum</Link></p>)}
      <MensajeError mensaje={estado.error} />
      <button className="boton" disabled={enviando}>{enviando ? "Enviando…" : modelo ? "Anotarme" : "Postularme"}</button>
    </form>
  );
}

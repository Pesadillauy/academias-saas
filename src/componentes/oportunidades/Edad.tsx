"use client";
import { useActionState } from "react";
import { declararNacimiento } from "@/acciones/oportunidades";
import { Campo, Input, MensajeError } from "@/componentes/ui/basicos";
import "./oportunidades.css";

/** Se pregunta una sola vez, sin adelantar la respuesta que habilita. Se guarda solo desde qué día puede. */
export function Edad({ mayor, hoy }: { mayor: false | null; hoy: string }) {
  const [estado, enviar, enviando] = useActionState(declararNacimiento, {});
  if (mayor === false) return <div className="op-caja"><h2>Todavía no podés usar esta parte</h2><p>Modelos y trabajo es solo para personas de 18 años o más. El resto de PulsoLook sigue igual para vos.</p></div>;
  return (
    <div className="op-caja">
      <h2>Antes de seguir, tu fecha de nacimiento</h2>
      <p>La preguntamos una sola vez y no se muestra a nadie. Solo guardamos desde qué día podés usar esta parte.</p>
      <form action={enviar}>
        <Campo etiqueta="Fecha de nacimiento"><Input type="date" name="nacimiento" required min="1900-01-01" max={hoy} autoComplete="bday" /></Campo>
        <MensajeError mensaje={estado.error} />
        <button className="boton" disabled={enviando}>{enviando ? "Guardando…" : "Continuar"}</button>
      </form>
    </div>
  );
}

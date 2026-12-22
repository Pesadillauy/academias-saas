"use client";
import Link from "@/componentes/ui/Enlace";
import { useActionState, useState } from "react";
import { aceptarLegales, type EstadoAceptar } from "@/acciones/legales";

/** `mayor`: null si nunca dijo su fecha de nacimiento. */
export function FormularioAceptar({ siguiente, mayor, hoy }: { siguiente: string; mayor: boolean | null; hoy: string }) {
  const [{ falta }, enviar, enviando] = useActionState<EstadoAceptar, FormData>(aceptarLegales, {});
  const [nacimiento, setNacimiento] = useState(""), [tutor, setTutor] = useState(false), [acepto, setAcepto] = useState(false);
  if (falta === "chico") return <p role="alert" className="mt-5 leading-relaxed">PulsoLook es para personas de 13 años o más, así que todavía no podés usarlo. No guardamos tu fecha de nacimiento. Para borrar la cuenta, <Link className="underline" href="/ayuda/pedir?tema=cuenta">escribinos</Link>.</p>;
  const menor = mayor === false || falta === "tutor";
  return (
    <form action={enviar} className="ayuda-form">
      <input type="hidden" name="siguiente" value={siguiente} />
      {mayor === null && <label>Tu fecha de nacimiento<input type="date" name="nacimiento" required min="1900-01-01" max={hoy} autoComplete="bday" value={nacimiento} onChange={(e) => setNacimiento(e.target.value)} /><small>No se muestra a nadie. Solo guardamos desde qué día sos mayor de edad.</small></label>}
      {menor && <div className="permiso-legal"><input id="tutor" type="checkbox" name="tutor" required checked={tutor} onChange={(e) => setTutor(e.target.checked)} /><label htmlFor="tutor">Mi madre, padre o tutor leyó estos textos y me autoriza a usar PulsoLook. Las compras las hace esa persona.</label></div>}
      <div className="permiso-legal"><input id="acepto" type="checkbox" name="acepto" required checked={acepto} onChange={(e) => setAcepto(e.target.checked)} /><label htmlFor="acepto">Leí y acepto los <Link className="underline" href="/legales/terminos" target="_blank">Términos</Link> y la <Link className="underline" href="/legales/privacidad" target="_blank">Política de privacidad</Link>, incluido que mis datos se guarden en servidores fuera de Uruguay.</label></div>
      {falta === "edad" && <p role="alert">Revisá la fecha de nacimiento.</p>}
      {falta === "acepto" && <p role="alert">Falta que aceptes los textos.</p>}
      {falta === "error" && <p role="alert">No pudimos guardarlo. Probá de nuevo.</p>}
      <button className="boton" disabled={enviando}>{enviando ? "Guardando…" : "Continuar"}</button>
    </form>
  );
}

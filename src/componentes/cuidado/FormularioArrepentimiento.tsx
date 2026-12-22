"use client";
import Link from "@/componentes/ui/Enlace";
import { useActionState, useState } from "react";
import { arrepentirse, type EstadoArrepentimiento } from "@/acciones/ayuda";

export function FormularioArrepentimiento({ conCuenta, compras }: { conCuenta: boolean; compras: { id: string; nombre: string }[] }) {
  const [estado, enviar, enviando] = useActionState<EstadoArrepentimiento, FormData>(arrepentirse, {});
  const [d, setD] = useState({ orden: compras.length === 1 ? compras[0].id : "", correo: "", texto: "" });
  // Controlado: al volver con un error, React vacía el formulario y se perdería lo escrito.
  const campo = (k: keyof typeof d) => ({ name: k, value: d[k], onChange: (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value }) });
  if (estado.recibido) return <p role="status" className="mt-5 rounded-2xl border border-borde bg-tarjeta p-4 leading-relaxed">Recibimos tu arrepentimiento el {estado.recibido} (hora de Uruguay). Guardá una captura de esta pantalla como constancia. Te respondemos a {d.correo}.</p>;
  return (
    <form action={enviar} className="ayuda-form">
      {conCuenta ? (
        <label>¿De qué compra te arrepentiste?<select {...campo("orden")} required><option value="" disabled>Elegí la compra</option>{compras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
      ) : <>
        <label>El correo con el que compraste<input type="email" autoComplete="email" maxLength={200} required {...campo("correo")} /></label>
        <label>¿Qué compraste y cuándo?<textarea rows={3} minLength={5} maxLength={1500} required {...campo("texto")} /><small>No pongas datos de tu tarjeta.</small></label>
        <label className="trampa" aria-hidden>No completar<input name="sitio" tabIndex={-1} autoComplete="off" /></label>
      </>}
      {!conCuenta && <p className="text-xs text-suave">Usamos estos datos solo para responderte. Quién los guarda y cómo borrarlos está en <Link className="underline" href="/legales/privacidad">Privacidad</Link>.</p>}
      {estado.error && <p role="alert">{estado.error}</p>}
      <button className="boton" disabled={enviando}>{enviando ? "Enviando…" : "Cancelar la compra"}</button>
    </form>
  );
}

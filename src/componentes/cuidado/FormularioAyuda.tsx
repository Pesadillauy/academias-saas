"use client";
import Link from "@/componentes/ui/Enlace";
import { useActionState, useState } from "react";
import { pedirAyuda, type EstadoAyuda } from "@/acciones/ayuda";
import { TEMAS_AYUDA, TEMAS_SIN_CUENTA } from "@/dominio/cuidado";

const PISTAS: Record<string, string> = {
  devolucion: "Qué pasó y por qué querés la devolución.",
  imagen: "Contanos quién aparece y si es menor de 18.",
  curso: "Qué curso es y qué pasó.",
  pago: "Qué compraste, cuándo y qué ves ahora. No pongas datos de tu tarjeta.",
  cuenta: "Qué querés hacer y qué te aparece. No pongas tu contraseña.",
};

export function FormularioAyuda({ tema: inicial, enlace, conCuenta, compras }: { tema: string; enlace: string; conCuenta: boolean; compras: { id: string; nombre: string }[] }) {
  const [estado, enviar, enviando] = useActionState<EstadoAyuda, FormData>(pedirAyuda, {});
  const [d, setD] = useState({ tema: inicial, texto: "", correo: "", enlace, orden: compras.length === 1 ? compras[0].id : "" });
  // Controlado: al volver con un error, React vacía el formulario y se perdería lo escrito.
  const campo = (k: keyof typeof d) => ({ name: k, value: d[k], onChange: (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value }) });
  if (estado.enviado) return <p role="status">Recibimos tu mensaje. Te vamos a responder a {d.correo}.</p>;
  const devolucion = d.tema === "devolucion";
  const sinCompras = devolucion && conCuenta && !compras.length;
  return (
    <form action={enviar} className="ayuda-form">
      <label>¿Sobre qué es?
        <select {...campo("tema")} required><option value="" disabled>Elegí una opción</option>{(conCuenta ? TEMAS_AYUDA : TEMAS_SIN_CUENTA).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
      </label>
      {sinCompras ? <p>No encontramos compras pagadas en esta cuenta. Si pagaste con otra, ingresá con esa. Si no, elegí “Un problema con un pago” y contanos.</p> : <>
        {devolucion && <label>¿Qué compra?<select {...campo("orden")} required><option value="" disabled>Elegí la compra</option>{compras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select><small>Mirá antes <Link className="underline" href="/legales/reembolsos">cuándo corresponde una devolución</Link>.</small></label>}
        {!conCuenta && <label>Tu correo<input type="email" autoComplete="email" maxLength={200} required {...campo("correo")} /><small>Te respondemos ahí.</small></label>}
        {(d.tema === "imagen" || d.tema === "curso") && <label>Enlace de la publicación o del curso<input inputMode="url" maxLength={500} required={d.tema === "imagen"} {...campo("enlace")} /><small>Abrila y copiá la dirección de arriba. Si no podés, escribí el nombre de quien la publicó.</small></label>}
        <label>Contanos<textarea rows={6} minLength={10} maxLength={2000} required {...campo("texto")} />{PISTAS[d.tema] && <small>{PISTAS[d.tema]}</small>}</label>
        <label className="trampa" aria-hidden>No completar<input name="sitio" tabIndex={-1} autoComplete="off" /></label>
        {!conCuenta && <p className="text-xs text-suave">Usamos estos datos solo para responderte. Quién los guarda y cómo borrarlos está en <Link className="underline" href="/legales/privacidad">Privacidad</Link>.</p>}
        {estado.error && <p role="alert">{estado.error}</p>}
        <button className="boton" disabled={enviando}>{enviando ? "Enviando…" : devolucion ? "Pedir la devolución" : "Enviar"}</button>
      </>}
    </form>
  );
}

"use client";
import Link from "@/componentes/ui/Enlace";
import { useEffect, useRef, useState } from "react";
import { guardarReceta } from "@/acciones/interactuar";
import { siguenEnTienda } from "@/acciones/tienda";
import { Icono } from "@/componentes/ui/Icono";
import { duracion, normalizarReceta, recetaVacia, resumenReceta, type GuiaReceta, type Receta } from "@/dominio/receta";
import { CamposReceta } from "./CamposReceta";

/** La receta dentro de un trabajo. Las casillas son para ir tildando mientras se trabaja: no se guardan. */
export function VerReceta({ trabajo, receta: r, repetida, abierta, propio, guardada, guardar }: {
  trabajo: string; receta: Receta; repetida: number; abierta?: boolean; propio: boolean; guardada: boolean; guardar: () => void;
}) {
  const [enTienda, setEnTienda] = useState<string[]>([]);
  const [vista, setVista] = useState(!!abierta);
  const enlazados = r.productos.flatMap((p) => p.producto_id ?? []).join();
  useEffect(() => {
    if (!vista || !enlazados) return;
    let vigente = true;
    siguenEnTienda(enlazados.split(",")).then((ids) => { if (vigente) setEnTienda(ids); }).catch(() => {});
    return () => { vigente = false; };
  }, [vista, enlazados]);
  return (
    <details className="receta" open={abierta} onToggle={(e) => { if (e.currentTarget.open) setVista(true); }}>
      <summary><Icono n="receta" t={22} /><span><strong>Receta del look</strong><small>{resumenReceta(r)}</small></span><Icono n="flecha" t={16} /></summary>
      <div className="receta-cuerpo">
        {r.productos.length > 0 && <section><h3>Productos</h3><ul>{r.productos.map((p, i) => (
          <li key={i}><label><input type="checkbox" /><span>{p.nombre}{p.marca && <small>{p.marca}</small>}</span>{p.cantidad && <b>{p.cantidad}</b>}</label>{p.producto_id && enTienda.includes(p.producto_id) && <Link className="receta-tienda" href={"/tienda/producto/" + p.producto_id}><Icono n="bolsa" t={16} />Ver en la tienda</Link>}</li>
        ))}</ul></section>}
        {(r.datos.length > 0 || r.minutos) && <section><h3>Medidas y técnica</h3><dl>
          {r.datos.map((x, i) => <div key={i}><dt>{x.nombre}</dt><dd>{x.valor}</dd></div>)}
          {r.minutos && <div><dt>Tiempo total</dt><dd>{duracion(r.minutos)}</dd></div>}
        </dl></section>}
        {r.pasos.length > 0 && <section><h3>Paso a paso</h3><ol>{r.pasos.map((p, i) => <li key={i}><label><input type="checkbox" /><span>{p}</span></label></li>)}</ol></section>}
        {r.nota && <p className="receta-nota">{r.nota}</p>}
        {repetida > 0 && <p className="receta-repetida">{repetida === 1 ? "Una persona ya la repitió" : `Ya la repitieron ${repetida} veces`}</p>}
        {!propio && <div className="receta-acciones">
          <button type="button" className="boton-2" aria-pressed={guardada} onClick={guardar}><Icono n="guardar" t={18} lleno={guardada} />{guardada ? "En tu recetario" : "Guardar receta"}</button>
          <Link className="boton" href={"/comunidad?publicar=trabajo&receta=" + trabajo}>Publicar mi versión</Link>
        </div>}
      </div>
    </details>
  );
}

/** Sumar, cambiar o quitar la receta de un trabajo ya publicado. Se monta al abrirla. */
export function EditarReceta({ trabajo, receta, guia, cerrar, alGuardar }: { trabajo: string; receta: Receta | null; guia: GuiaReceta; cerrar: () => void; alGuardar: (r: Receta | null) => void }) {
  const hoja = useRef<HTMLDialogElement>(null);
  const [valor, setValor] = useState<Receta>(() => receta ?? recetaVacia());
  const [estado, setEstado] = useState("");
  useEffect(() => hoja.current?.showModal(), []);
  async function enviar(nueva: Receta | null) {
    setEstado("Guardando…");
    const r = await guardarReceta(trabajo, nueva ? JSON.stringify(nueva) : "").catch(() => ({ error: "Sin conexión. Probá de nuevo." }));
    if (r.error) return setEstado(r.error);
    alGuardar(nueva);
    hoja.current?.close();
  }
  const limpia = normalizarReceta(valor), ocupado = estado === "Guardando…";
  return (
    <dialog ref={hoja} className="hoja hoja-receta" aria-label="Receta del look" onClose={cerrar}>
      <header><h2>Receta del look</h2><button type="button" aria-label="Cerrar" onClick={() => hoja.current?.close()}><Icono n="cerrar" /></button></header>
      <CamposReceta valor={valor} cambiar={setValor} guia={guia} />
      {estado && <p role="status">{estado}</p>}
      <footer>
        {receta && <button type="button" className="boton-2" disabled={ocupado} onClick={() => enviar(null)}>Quitar receta</button>}
        <button type="button" className="boton" disabled={!limpia || ocupado} onClick={() => enviar(limpia)}>Guardar</button>
      </footer>
    </dialog>
  );
}

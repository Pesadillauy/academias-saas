"use client";
import { useEffect, useState } from "react";
import { sugerirProductos } from "@/acciones/tienda";
import { Icono } from "@/componentes/ui/Icono";

interface Sugerido { id: string; nombre: string; marca: string | null }

/** Mientras se escribe un producto de la receta, ofrece los parecidos de la tienda para enlazarlo. */
export function SugerirProducto({ nombre, enlazado, elegir, quitar }: { nombre: string; enlazado: boolean; elegir: (p: Sugerido) => void; quitar: () => void }) {
  const [hallados, setHallados] = useState<{ para: string; lista: Sugerido[] }>({ para: "", lista: [] });
  const texto = nombre.trim();
  useEffect(() => {
    if (enlazado || texto.length < 3) return;
    let vigente = true;
    const t = setTimeout(() => sugerirProductos(texto).then((lista) => { if (vigente) setHallados({ para: texto, lista }); }).catch(() => {}), 500);
    return () => { vigente = false; clearTimeout(t); };
  }, [texto, enlazado]);
  if (enlazado) return <p className="sugeridos"><Icono n="bolsa" t={16} />Enlazado a la tienda<button type="button" onClick={quitar}>Quitar enlace</button></p>;
  if (hallados.para !== texto || !hallados.lista.length) return null;
  return <div className="sugeridos">En la tienda:{hallados.lista.map((p) => <button key={p.id} type="button" onClick={() => elegir(p)}>{p.nombre}{p.marca && ` · ${p.marca}`}</button>)}</div>;
}

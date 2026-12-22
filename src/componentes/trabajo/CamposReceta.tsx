"use client";
import { SugerirProducto } from "@/componentes/tienda/SugerirProducto";
import { Icono } from "@/componentes/ui/Icono";
import { LARGO, MAX_DATOS, MAX_MINUTOS, MAX_PASOS, MAX_PRODUCTOS, type Dato, type GuiaReceta, type Producto, type Receta } from "@/dominio/receta";

/** Editor de la receta, igual al publicar y al editar. Los renglones vacíos se descartan al guardar. */
export function CamposReceta({ valor: r, cambiar, guia }: { valor: Receta; cambiar: (r: Receta) => void; guia: GuiaReceta }) {
  const poner = (c: Partial<Receta>) => cambiar({ ...r, ...c });
  const producto = (i: number, c: Partial<Producto>) => poner({ productos: r.productos.map((p, n) => (n === i ? { ...p, ...c } : p)) });
  const dato = (i: number, c: Partial<Dato>) => poner({ datos: r.datos.map((p, n) => (n === i ? { ...p, ...c } : p)) });
  const sinUsar = guia.datos.filter((g) => !r.datos.some((x) => x.nombre === g.nombre));
  return (
    // Enter pasa de largo: si no, publicaría el trabajo a medio escribir.
    <div className="receta-campos" onKeyDown={(e) => { if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault(); }}>
      <fieldset>
        <legend>Productos</legend>
        {r.productos.map((p, i) => (
          <div key={i} className="receta-fila">
            <input className="largo" value={p.nombre} maxLength={LARGO.nombre} onChange={(e) => producto(i, { nombre: e.target.value, producto_id: undefined })} placeholder={i ? "Otro producto" : guia.producto} aria-label={`Producto ${i + 1}`} />
            <input value={p.cantidad ?? ""} maxLength={LARGO.cantidad} onChange={(e) => producto(i, { cantidad: e.target.value })} placeholder={i ? "Cantidad" : guia.cantidad} aria-label={`Cantidad del producto ${i + 1}`} />
            <input value={p.marca ?? ""} maxLength={LARGO.marca} onChange={(e) => producto(i, { marca: e.target.value })} placeholder="Marca" aria-label={`Marca del producto ${i + 1}`} />
            <button type="button" aria-label={`Quitar producto ${i + 1}`} onClick={() => poner({ productos: r.productos.filter((_, n) => n !== i) })}><Icono n="cerrar" t={16} /></button>
            <SugerirProducto nombre={p.nombre} enlazado={!!p.producto_id} elegir={(x) => producto(i, { nombre: x.nombre.slice(0, LARGO.nombre), marca: x.marca?.slice(0, LARGO.marca) ?? "", producto_id: x.id })} quitar={() => producto(i, { producto_id: undefined })} />
          </div>
        ))}
        {r.productos.length < MAX_PRODUCTOS && <button type="button" className="receta-sumar" onClick={() => poner({ productos: [...r.productos, { nombre: "" }] })}><Icono n="mas" t={16} />Sumar producto</button>}
      </fieldset>
      <fieldset>
        <legend>Medidas y técnica</legend>
        {r.datos.map((p, i) => (
          <div key={i} className="receta-fila dato">
            <input value={p.nombre} maxLength={LARGO.dato} onChange={(e) => dato(i, { nombre: e.target.value })} placeholder="Qué" aria-label={`Medida ${i + 1}`} />
            <input value={p.valor} maxLength={LARGO.valor} onChange={(e) => dato(i, { valor: e.target.value })} placeholder={guia.datos.find((g) => g.nombre === p.nombre)?.ejemplo || "Cuánto o cómo"} aria-label={p.nombre || `Valor de la medida ${i + 1}`} />
            <button type="button" aria-label={`Quitar ${p.nombre || "medida"}`} onClick={() => poner({ datos: r.datos.filter((_, n) => n !== i) })}><Icono n="cerrar" t={16} /></button>
          </div>
        ))}
        {r.datos.length < MAX_DATOS && (
          <div className="fichas">
            {sinUsar.map((g) => <button key={g.nombre} type="button" onClick={() => poner({ datos: [...r.datos, { nombre: g.nombre, valor: "" }] })}>+ {g.nombre}</button>)}
            <button type="button" onClick={() => poner({ datos: [...r.datos, { nombre: "", valor: "" }] })}>+ Otra</button>
          </div>
        )}
      </fieldset>
      <label>Pasos, uno por renglón
        <textarea rows={4} maxLength={MAX_PASOS * LARGO.paso} value={r.pasos.join("\n")} onChange={(e) => poner({ pasos: e.target.value.split("\n") })} placeholder={guia.pasos} />
      </label>
      <label>Tiempo total, en minutos
        <input type="number" inputMode="numeric" min={1} max={MAX_MINUTOS} value={r.minutos || ""} onChange={(e) => poner({ minutos: Number(e.target.value) || undefined })} placeholder="45" />
      </label>
      <label>Consejo o cuidado
        <textarea rows={2} maxLength={LARGO.nota} value={r.nota ?? ""} onChange={(e) => poner({ nota: e.target.value })} placeholder="Qué tener en cuenta para que salga bien" />
      </label>
    </div>
  );
}

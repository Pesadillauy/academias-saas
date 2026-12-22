import { guardarProducto } from "@/acciones/tienda";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { FotosLocal } from "@/componentes/perfil/FotosLocal";
import { AreaTexto, Campo, Input, Selector, Tarjeta } from "@/componentes/ui/basicos";
import { MAX_FOTOS_PRODUCTO, MONEDAS_TIENDA, repartoVenta } from "@/dominio/tienda";
import { importe } from "@/dominio/local";
import { listarRubros } from "@/lib/catalogo";
import { reglasTienda, type ProductoTarjeta } from "@/lib/tienda";
import "@/componentes/perfil/perfil.css";
import "./tienda.css";

export async function FormularioProducto({ p }: { p?: ProductoTarjeta }) {
  const [rubros, reglas] = await Promise.all([listarRubros(), reglasTienda()]);
  const suyos = p?.productos_rubros.map((r) => r.rubros?.id) ?? [];
  const reparto = p && reglas?.comision_bps != null ? repartoVenta(Number(p.precio_centavos), reglas.comision_bps) : null;
  return (
    <form action={guardarProducto}>
      {p && <input type="hidden" name="id" value={p.id} />}
      <Tarjeta className="grid gap-5 p-5 md:grid-cols-2">
        <div className="md:col-span-2"><p className="mb-2 text-sm font-medium">Fotos <span className="font-normal text-suave">(hasta {MAX_FOTOS_PRODUCTO}, la primera es la principal)</span></p><FotosLocal key={p?.fotos.join() ?? ""} guardadas={p?.fotos ?? []} max={MAX_FOTOS_PRODUCTO} de="del producto" /></div>
        <Campo etiqueta="Nombre del producto"><Input name="nombre" required minLength={2} maxLength={120} defaultValue={p?.nombre} placeholder="Tijera de corte 6 pulgadas" /></Campo>
        <Campo etiqueta="Marca (opcional)"><Input name="marca" maxLength={80} defaultValue={p?.marca ?? ""} /></Campo>
        <Campo etiqueta="Precio" ayuda={reparto && p ? `Con la compra directa recibirías ${importe({ centavos: reparto.vendedor, moneda: p.moneda })}, menos lo que cobre el medio de pago.` : undefined}><Input name="precio" required inputMode="decimal" defaultValue={p ? String(Number(p.precio_centavos) / 100).replace(".", ",") : ""} placeholder="2500" /></Campo>
        <Campo etiqueta="Moneda"><Selector name="moneda" defaultValue={p?.moneda ?? "UYU"}>{MONEDAS_TIENDA.map((m) => <option key={m}>{m}</option>)}</Selector></Campo>
        <fieldset className="md:col-span-2"><legend className="mb-2 text-sm font-medium">Para qué rubros sirve</legend><div className="rubros-producto">{rubros.map((r) => <label key={r.id}><input type="checkbox" name="rubro" value={r.id} defaultChecked={suyos.includes(r.id)} />{r.nombre}</label>)}</div></fieldset>
        <div className="md:col-span-2"><Campo etiqueta="Descripción"><AreaTexto name="descripcion" className="min-h-32" maxLength={3000} defaultValue={p?.descripcion ?? ""} placeholder="Medidas, materiales, garantía, qué trae la caja." /></Campo></div>
        <div className="md:col-span-2"><Campo etiqueta="Enlace para comprarlo en tu página (opcional)"><Input name="enlace" inputMode="url" autoCapitalize="none" defaultValue={p?.enlace ?? ""} placeholder="https://tumarca.com/tijera" /></Campo></div>
        <div className="md:col-span-2"><Campo etiqueta="Unidades que te quedan (opcional)" ayuda="Se descuentan solas con cada venta pagada en PulsoLook. Vacío: no llevamos la cuenta."><Input name="stock" type="number" min={0} max={100000} step={1} inputMode="numeric" defaultValue={p?.stock ?? ""} /></Campo></div>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium"><input type="checkbox" name="disponible" defaultChecked={p?.disponible ?? true} className="size-5 accent-electrico" />Tengo stock</label>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium"><input type="checkbox" name="publicado" defaultChecked={p?.publicado ?? true} className="size-5 accent-electrico" />Mostrar en la tienda</label>
        <div className="md:col-span-2"><BotonEnvio>{p ? "Guardar" : "Agregar producto"}</BotonEnvio></div>
      </Tarjeta>
    </form>
  );
}

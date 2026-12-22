"use client";
import { startTransition, useActionState } from "react";
import { guardarOportunidad } from "@/acciones/oportunidades";
import { AreaTexto, Campo, Input, MensajeError, Selector } from "@/componentes/ui/basicos";
import { JORNADAS, LUGARES, PERIODOS, type Oportunidad, type TipoOportunidad } from "@/dominio/oportunidades";
import "./oportunidades.css";

const EJEMPLOS: Record<TipoOportunidad, [string, string]> = {
  modelo: ["Modelo para corte con degradado", "Qué vas a practicar, cuánto dura y quién te acompaña."],
  empleo: ["Barbero para los fines de semana", "Tareas, días y horarios, y qué ofrecés."],
  sillon: ["Sillón en barbería con clientela", "Qué incluye: insumos, lavacabezas, turnos, horarios."],
};

export interface Opciones { rubros: { id: string; nombre: string }[]; academias: { id: string; nombre: string }[]; paises: { codigo: string; nombre: string }[]; hoy: string }

/** Se envía a mano para que un error no borre lo escrito. */
export function Formulario({ tipo, inicial, opciones }: { tipo: TipoOportunidad; inicial: Partial<Oportunidad & { rubro_id: string; academia_id: string | null }>; opciones: Opciones }) {
  const [estado, enviar, enviando] = useActionState(guardarOportunidad, {});
  const [titulo, detalle] = EJEMPLOS[tipo], modelo = tipo === "modelo";
  return (
    <form className="op-form" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => enviar(f)); }}>
      <input type="hidden" name="tipo" value={tipo} />
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      <Campo etiqueta="Título"><Input name="titulo" required minLength={5} maxLength={90} defaultValue={inicial.titulo} placeholder={titulo} /></Campo>
      <div className="op-dos">
        <Campo etiqueta="Rubro"><Selector name="rubro_id" required defaultValue={inicial.rubro_id ?? ""}><option value="" disabled>Elegí uno</option>{opciones.rubros.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</Selector></Campo>
        {!modelo && <Campo etiqueta="Nombre del lugar"><Input name="negocio" required minLength={2} maxLength={80} defaultValue={inicial.negocio ?? ""} /></Campo>}
        {modelo && <Campo etiqueta="¿Dónde se hace?"><Selector name="lugar" required defaultValue={inicial.lugar ?? ""}><option value="" disabled>Elegí uno</option>{Object.entries(LUGARES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Selector></Campo>}
        {opciones.academias.length > 0 && <Campo etiqueta="Publicar como"><Selector name="academia_id" defaultValue={inicial.academia_id ?? ""}><option value="">Mi perfil</option>{opciones.academias.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</Selector></Campo>}
      </div>
      <Campo etiqueta="Descripción" ayuda="Sin teléfono, correo ni dirección exacta: cualquiera puede leerlo. Eso lo arreglan por mensaje cuando aceptes a alguien."><AreaTexto name="detalle" required minLength={10} maxLength={1000} rows={5} defaultValue={inicial.detalle} placeholder={detalle} /></Campo>
      <Campo etiqueta="Qué necesitás de la persona (opcional)"><Input name="requisitos" maxLength={300} defaultValue={inicial.requisitos ?? ""} placeholder={modelo ? "Pelo de 5 cm o más, sin teñir" : "Herramientas propias"} /></Campo>
      <div className="op-dos">
        <Campo etiqueta="País"><Selector name="pais" required defaultValue={inicial.pais ?? ""}><option value="" disabled>Elegí uno</option>{opciones.paises.map((p) => <option key={p.codigo} value={p.codigo}>{p.nombre}</option>)}</Selector></Campo>
        <Campo etiqueta="Ciudad"><Input name="ciudad" required minLength={2} maxLength={70} defaultValue={inicial.ciudad} /></Campo>
        <Campo etiqueta="Barrio o zona (opcional)"><Input name="zona" maxLength={70} defaultValue={inicial.zona ?? ""} /></Campo>
        <Campo etiqueta="Horario (opcional)"><Input name="horario" maxLength={80} defaultValue={inicial.horario ?? ""} placeholder={modelo ? "De 15 a 17" : "Martes a sábados de 10 a 19"} /></Campo>
        {modelo && <Campo etiqueta="Fecha (opcional)"><Input type="date" name="fecha" min={inicial.fecha && inicial.fecha < opciones.hoy ? inicial.fecha : opciones.hoy} defaultValue={inicial.fecha ?? ""} /></Campo>}
        {modelo && <Campo etiqueta="¿Cuántas personas?"><Input type="number" name="cupos" required min={1} max={20} defaultValue={inicial.cupos ?? 1} /></Campo>}
        {tipo === "empleo" && <Campo etiqueta="Jornada"><Selector name="jornada" required defaultValue={inicial.jornada ?? "completa"}>{Object.entries(JORNADAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Selector></Campo>}
        <Campo etiqueta={modelo ? "¿Cuánto paga quien viene?" : tipo === "empleo" ? "Sueldo (opcional)" : "Precio (opcional)"} ayuda={`En la moneda del país. ${modelo ? "Vacío es gratis." : "Vacío es a convenir."}`}><Input type="number" name="monto" min={0} step="any" inputMode="decimal" defaultValue={inicial.monto_centavos ? Number(inicial.monto_centavos) / 100 : ""} /></Campo>
        {!modelo && <Campo etiqueta="El monto es"><Selector name="periodo" defaultValue={inicial.periodo ?? "mes"}>{Object.entries(PERIODOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Selector></Campo>}
      </div>
      {modelo && <label className="permiso"><input type="checkbox" name="con_docente" defaultChecked={inicial.con_docente} /><span>Va a haber un docente presente</span></label>}
      {tipo === "empleo" && <label className="permiso"><input type="checkbox" name="sin_experiencia" defaultChecked={inicial.sin_experiencia} /><span>Puede ser alguien que recién empieza</span></label>}
      <MensajeError mensaje={estado.error} />
      <button className="boton" disabled={enviando}>{enviando ? "Guardando…" : inicial.id ? "Guardar cambios" : "Publicar"}</button>
    </form>
  );
}

"use client";
import { useState, useTransition, type FormEvent } from "react";
import { guardarAgenda } from "@/acciones/turnos";
import { Boton, Campo, AreaTexto, Input, MensajeError, Selector, Tarjeta } from "@/componentes/ui/basicos";
import { Icono } from "@/componentes/ui/Icono";
import { ALCANCES, ANTICIPACIONES, DIAS, duracion, DURACIONES, MONEDAS, PASOS, ZONAS, type Agenda } from "@/dominio/turnos";
import "./turnos.css";

type ConClave<T> = T & { clave: number };
let contador = 0;
const conClave = <T,>(x: T): ConClave<T> => ({ ...x, clave: ++contador });
const pesos = (c: number | null) => (c ? (c / 100).toFixed(c % 100 ? 2 : 0).replace(".", ",") : "");

function Quitar({ alTocar, nombre }: { alTocar: () => void; nombre: string }) {
  return <button type="button" className="agenda-quitar" onClick={alTocar} aria-label={nombre}><Icono n="cerrar" t={18} /></button>;
}

/** Servicios, horarios, descansos y reglas de una agenda, en un solo formulario. */
export function EditorAgenda({ agenda, moneda, academiaId, hoy }: { agenda: Agenda; moneda: string; academiaId?: string; hoy: string }) {
  const [servicios, setServicios] = useState(() => (agenda.servicios.length ? agenda.servicios : [{ nombre: "", duracion_min: 30, precio_centavos: null, moneda }]).map(conClave));
  const [horarios, setHorarios] = useState(() => agenda.horarios.map(conClave));
  const [cerrados, setCerrados] = useState(() => agenda.cerrados.map(conClave));
  const [error, setError] = useState<string | null>(null);
  const [guardando, empezar] = useTransition();

  const sumarHorario = (dia: number) => setHorarios((l) => {
    const previo = l.filter((h) => h.dia === dia).at(-1), modelo = l.filter((h) => h.dia === dia - 1);
    // Al abrir un día se copia el anterior: casi siempre se repite.
    const nuevos = previo ? [{ dia, desde: "", hasta: "" }] : modelo.length ? modelo.map(({ desde, hasta }) => ({ dia, desde, hasta })) : [{ dia, desde: "10:00", hasta: "19:00" }];
    return [...l, ...nuevos.map(conClave)];
  });
  // Los campos son libres para poder copiar los horarios que se están escribiendo.
  const cambiar = (clave: number, campo: "desde" | "hasta", valor: string) => setHorarios((l) => l.map((h) => (h.clave === clave ? { ...h, [campo]: valor } : h)));

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    empezar(async () => { setError((await guardarAgenda(fd))?.error ?? null); });
  }

  return (
    <form onSubmit={guardar} className="agenda-editor space-y-6">
      {academiaId && <input type="hidden" name="academia_id" value={academiaId} />}
      <Tarjeta className="p-4 sm:p-6">
        <label className="agenda-activa"><span><b>Recibir turnos</b><small>Si lo apagás, el botón desaparece y los turnos ya reservados siguen.</small></span><input type="checkbox" name="activa" defaultChecked={agenda.activa} /></label>
      </Tarjeta>

      <Tarjeta className="space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="font-display text-lg font-semibold">Servicios</h2><p className="mt-1 text-sm text-suave">Sin precio se muestra “a consultar”.</p></div>
          <label className="flex items-center gap-2 text-sm">Moneda<Selector name="moneda" defaultValue={moneda} className="w-auto!">{MONEDAS.map((m) => <option key={m}>{m}</option>)}</Selector></label>
        </div>
        {servicios.map((s, i) => (
          <div key={s.clave} className="agenda-servicio">
            <input type="hidden" name="servicio_id" value={s.id ?? ""} />
            <Input name="servicio_nombre" aria-label={`Servicio ${i + 1}`} defaultValue={s.nombre} maxLength={80} placeholder="Ej: Corte y barba" />
            <Selector name="servicio_duracion" aria-label={`Duración del servicio ${i + 1}`} defaultValue={s.duracion_min}>
              {[...new Set([...DURACIONES, s.duracion_min])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{duracion(m)}</option>)}
            </Selector>
            <Input name="servicio_precio" aria-label={`Precio del servicio ${i + 1}`} defaultValue={pesos(s.precio_centavos)} inputMode="decimal" placeholder="Precio" />
            <Quitar nombre={`Quitar el servicio ${i + 1}`} alTocar={() => setServicios((l) => l.filter((x) => x.clave !== s.clave))} />
          </div>
        ))}
        {servicios.length < 40 && <Boton type="button" variante="secundario" onClick={() => setServicios((l) => [...l, conClave({ nombre: "", duracion_min: 30, precio_centavos: null, moneda })])}><Icono n="mas" t={16} />Sumar servicio</Boton>}
      </Tarjeta>

      <Tarjeta className="p-4 sm:p-6">
        <h2 className="font-display text-lg font-semibold">Horarios de atención</h2>
        <p className="mb-3 mt-1 text-sm text-suave">Si cortás al mediodía, sumá dos horarios en el mismo día.</p>
        {DIAS.map((nombre, i) => {
          const dia = i + 1, delDia = horarios.filter((h) => h.dia === dia);
          return (
            <div key={dia} className="agenda-dia">
              <label><input type="checkbox" checked={delDia.length > 0} onChange={(e) => (e.target.checked ? sumarHorario(dia) : setHorarios((l) => l.filter((h) => h.dia !== dia)))} />{nombre}</label>
              <div>
                {!delDia.length && <span className="text-sm text-suave">Cerrado</span>}
                {delDia.map((h, j) => (
                  <div key={h.clave} className="agenda-horario">
                    <Input type="time" required name={`desde_${dia}`} aria-label={`${nombre}, desde`} value={h.desde} onChange={(e) => cambiar(h.clave, "desde", e.target.value)} />
                    <span>a</span>
                    <Input type="time" required name={`hasta_${dia}`} aria-label={`${nombre}, hasta`} value={h.hasta} onChange={(e) => cambiar(h.clave, "hasta", e.target.value)} />
                    {j > 0 ? <Quitar nombre={`Quitar este horario del ${nombre.toLowerCase()}`} alTocar={() => setHorarios((l) => l.filter((x) => x.clave !== h.clave))} />
                      : delDia.length < 4 && <button type="button" className="agenda-quitar" onClick={() => sumarHorario(dia)} aria-label={`Sumar otro horario al ${nombre.toLowerCase()}`}><Icono n="mas" t={18} /></button>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </Tarjeta>

      <Tarjeta className="space-y-4 p-4 sm:p-6">
        <div><h2 className="font-display text-lg font-semibold">Feriados y vacaciones</h2><p className="mt-1 text-sm text-suave">Esos días no se ofrecen. Si ya tenés turnos reservados, cancelalos desde la agenda.</p></div>
        {cerrados.map((c) => (
          <div key={c.clave} className="agenda-horario">
            <Input type="date" name="cerrado_desde" aria-label="Desde" min={hoy < (c.desde || hoy) ? hoy : c.desde || hoy} defaultValue={c.desde} /><span>a</span>
            <Input type="date" name="cerrado_hasta" aria-label="Hasta" defaultValue={c.hasta} />
            <Quitar nombre="Quitar estos días" alTocar={() => setCerrados((l) => l.filter((x) => x.clave !== c.clave))} />
          </div>
        ))}
        {cerrados.length < 40 && <Boton type="button" variante="secundario" onClick={() => setCerrados((l) => [...l, conClave({ desde: "", hasta: "" })])}><Icono n="mas" t={16} />Sumar días</Boton>}
      </Tarjeta>

      <Tarjeta className="p-4 sm:p-6">
        <h2 className="mb-4 font-display text-lg font-semibold">Cómo se reserva</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Al reservar"><Selector name="confirma" defaultValue={agenda.confirma_sola ? "sola" : "mano"}><option value="sola">Queda confirmado solo</option><option value="mano">Lo confirmo yo</option></Selector></Campo>
          <Campo etiqueta="Personas que atienden a la vez" ayuda="Con 2, se pueden reservar dos turnos a la misma hora."><Input type="number" name="puestos" min={1} max={20} required defaultValue={agenda.puestos} /></Campo>
          <Campo etiqueta="Ofrecer un turno cada"><Selector name="paso_min" defaultValue={agenda.paso_min}>{PASOS.map((p) => <option key={p} value={p}>{duracion(p)}</option>)}</Selector></Campo>
          <Campo etiqueta="Se puede reservar hasta"><Selector name="anticipacion_horas" defaultValue={agenda.anticipacion_horas}>{ANTICIPACIONES.map(([n, t]) => <option key={n} value={n}>{t}</option>)}</Selector></Campo>
          <Campo etiqueta="Mostrar turnos de los próximos"><Selector name="dias_adelante" defaultValue={agenda.dias_adelante}>{ALCANCES.map(([n, t]) => <option key={n} value={n}>{t}</option>)}</Selector></Campo>
          <Campo etiqueta="País de la agenda" ayuda="Define la hora de los turnos."><Selector name="zona" defaultValue={agenda.zona}>{ZONAS.map(([z, t]) => <option key={z} value={z}>{t}</option>)}</Selector></Campo>
        </div>
        <div className="mt-4"><Campo etiqueta="Aclaración para quien reserva (opcional)"><AreaTexto name="aclaracion" maxLength={500} defaultValue={agenda.aclaracion} placeholder="Ej: Vení con el pelo limpio. Tolerancia de 10 minutos." /></Campo></div>
      </Tarjeta>

      <div role="alert"><MensajeError mensaje={error} /></div>
      <Boton type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Boton>
    </form>
  );
}

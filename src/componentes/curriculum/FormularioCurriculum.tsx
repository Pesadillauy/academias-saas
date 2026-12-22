"use client";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { guardarCurriculum } from "@/acciones/curriculum";
import { AreaTexto, Boton, Campo, Input, MensajeError, Tarjeta } from "@/componentes/ui/basicos";
import { MAX_EXPERIENCIAS, MAX_TRABAJOS_CV, SECCIONES_CV, type DatosCurriculum, type Experiencia, type SeccionCv } from "@/dominio/curriculum";
import "./curriculum.css";

interface Props {
  datos: DatosCurriculum; compartido: boolean; oficio: string;
  certificados: { codigo: string; titulo: string; academia: string }[];
  trabajos: { id: string; texto: string; foto: string }[];
}

const Titulo = ({ children, ayuda }: { children: string; ayuda: string }) => <div><h2 className="font-display text-lg font-semibold">{children}</h2><p className="mt-1 text-sm text-suave">{ayuda}</p></div>;

export function FormularioCurriculum({ datos, compartido, oficio, certificados, trabajos }: Props) {
  const [error, setError] = useState(""), [guardando, empezar] = useTransition();
  const proxima = useRef(datos.experiencia.length);
  const [experiencias, setExperiencias] = useState<(Partial<Experiencia> & { k: number })[]>(() => datos.experiencia.map((e, k) => ({ ...e, k })));
  const [elegidos, setElegidos] = useState(() => datos.trabajos.filter((t) => trabajos.some((x) => x.id === t)));

  // Se envía a mano para que un error no borre lo escrito.
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    setError("");
    empezar(async () => {
      const r = await guardarCurriculum({}, fd).catch((x) => { if (x?.digest?.startsWith?.("NEXT_REDIRECT")) throw x; return { error: "Sin conexión. Probá de nuevo." }; });
      if (r?.error) setError(r.error);
    });
  }
  const alternar = (id: string) => setElegidos((x) => (x.includes(id) ? x.filter((t) => t !== id) : [...x, id]));

  return (
    <form onSubmit={enviar} className="space-y-6">
      <Tarjeta className="space-y-5 p-4 sm:p-6">
        <Titulo ayuda="Tu nombre, foto, ciudad y especialidades salen de tu perfil.">Presentación</Titulo>
        <Campo etiqueta="A qué te dedicás"><Input name="titular" maxLength={90} defaultValue={datos.titular ?? oficio} placeholder="Barbero especializado en degradados" /></Campo>
        <Campo etiqueta="Sobre vos"><AreaTexto name="presentacion" maxLength={600} rows={4} defaultValue={datos.presentacion ?? ""} placeholder="Qué sabés hacer, cómo trabajás y qué te gusta de tu oficio." /></Campo>
        <Campo etiqueta="Qué trabajo buscás (opcional)"><Input name="busca" maxLength={160} defaultValue={datos.busca ?? ""} placeholder="Barbería en Montevideo, jornada completa" /></Campo>
        <div className="grid gap-4 md:grid-cols-2">
          <Campo etiqueta="Teléfono (opcional)"><Input name="telefono" type="tel" maxLength={25} defaultValue={datos.telefono ?? ""} placeholder="+598 99 123 456" /></Campo>
          <Campo etiqueta="Correo (opcional)"><Input name="correo" type="email" maxLength={120} defaultValue={datos.correo ?? ""} placeholder="nombre@correo.com" /></Campo>
        </div>
        <p className="text-sm text-suave">Si completás el teléfono o el correo, los ve cualquiera que tenga el enlace.</p>
      </Tarjeta>

      <Tarjeta className="space-y-5 p-4 sm:p-6">
        <Titulo ayuda="Dónde trabajaste o hiciste prácticas. Empezá por lo más reciente.">Experiencia</Titulo>
        {experiencias.map((x, i) => (
          <fieldset key={x.k} className="cv-experiencia">
            <legend className="sr-only">Experiencia {i + 1}</legend>
            <div className="grid gap-4 md:grid-cols-3">
              <Campo etiqueta="Puesto"><Input name="exp_puesto" maxLength={80} defaultValue={x.puesto ?? ""} placeholder="Colorista" /></Campo>
              <Campo etiqueta="Lugar"><Input name="exp_lugar" maxLength={80} defaultValue={x.lugar ?? ""} /></Campo>
              <Campo etiqueta="Fechas"><Input name="exp_periodo" maxLength={40} defaultValue={x.periodo ?? ""} placeholder="2024 a hoy" /></Campo>
            </div>
            <Campo etiqueta="Qué hacías (opcional)"><Input name="exp_detalle" maxLength={300} defaultValue={x.detalle ?? ""} /></Campo>
            <button type="button" className="cv-quitar" onClick={() => setExperiencias((l) => l.filter((e) => e.k !== x.k))}>Quitar esta experiencia</button>
          </fieldset>
        ))}
        {experiencias.length < MAX_EXPERIENCIAS && <Boton type="button" variante="secundario" className="min-h-11" onClick={() => setExperiencias((l) => [...l, { k: proxima.current++ }])}>Agregar experiencia</Boton>}
      </Tarjeta>

      <Tarjeta className="space-y-5 p-4 sm:p-6">
        <Titulo ayuda="Se completa solo con lo que hacés en PulsoLook. Desmarcá lo que no quieras mostrar.">Qué se ve</Titulo>
        <div className="grid gap-x-6 sm:grid-cols-2">
          {(Object.keys(SECCIONES_CV) as SeccionCv[]).map((s) => (
            <label key={s} className="cv-opcion"><input type="checkbox" name="mostrar" value={s} defaultChecked={!datos.ocultas.includes(s)} />{SECCIONES_CV[s]}</label>
          ))}
        </div>
        {certificados.length > 0 && (
          <fieldset>
            <legend className="text-sm font-medium">Tus certificados</legend>
            {certificados.map((c) => (
              <label key={c.codigo} className="cv-opcion">
                <input type="hidden" name="certificado_propio" value={c.codigo} />
                <input type="checkbox" name="certificado" value={c.codigo} defaultChecked={!datos.certificadosOcultos.includes(c.codigo)} />
                <span>{c.titulo} <small className="text-suave">{c.academia}</small></span>
              </label>
            ))}
          </fieldset>
        )}
        {trabajos.length > 0 && (
          <fieldset>
            <legend className="text-sm font-medium">Tus trabajos</legend>
            <p className="mt-1 text-sm text-suave">Elegí hasta {MAX_TRABAJOS_CV}. Si no elegís ninguno, se muestran los últimos.</p>
            {elegidos.map((id) => <input key={id} type="hidden" name="trabajo" value={id} />)}
            <div className="cv-elegir">
              {trabajos.map((t) => {
                const n = elegidos.indexOf(t.id) + 1;
                return (
                  <button key={t.id} type="button" aria-pressed={n > 0} aria-label={"Mostrar: " + t.texto.slice(0, 80)} disabled={!n && elegidos.length >= MAX_TRABAJOS_CV} onClick={() => alternar(t.id)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={t.foto} alt="" loading="lazy" />{n > 0 && <b>{n}</b>}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
      </Tarjeta>

      <div role="alert"><MensajeError mensaje={error} /></div>
      <div className="flex flex-wrap gap-3">
        {!compartido && <Boton type="submit" name="op" value="compartir" className="min-h-11" disabled={guardando}>{guardando ? "Guardando…" : "Guardar y compartir"}</Boton>}
        <Boton type="submit" name="op" value="guardar" variante={compartido ? "primario" : "secundario"} className="min-h-11" disabled={guardando}>{guardando ? "Guardando…" : compartido ? "Guardar cambios" : "Guardar sin compartir"}</Boton>
      </div>
    </form>
  );
}

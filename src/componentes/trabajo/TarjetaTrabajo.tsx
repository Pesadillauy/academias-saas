"use client";
import Link from "@/componentes/ui/Enlace";
import { useRef, useState } from "react";
import { borrarTrabajo, editarTrabajo, fijarTrabajo, guardar, gustar, seguir } from "@/acciones/interactuar";
import { Denunciar } from "@/componentes/cuidado/Denunciar";
import { BotonPista } from "@/componentes/red/Musica";
import { Avatar } from "@/componentes/ui/Avatar";
import { Icono } from "@/componentes/ui/Icono";
import type { GuiaReceta, Receta } from "@/dominio/receta";
import { Comentarios } from "./Comentarios";
import { Compartir } from "./Compartir";
import { Fotos } from "./Fotos";
import { recordado, recordar, recordarSeguido, sigueA } from "./memoria";
import { EditarReceta, VerReceta } from "./Receta";
import { TextoRico } from "./TextoRico";

export interface Yo { id: string; nombre: string; foto: string | null }
export interface DatosComentario { id: string; autor: string; nombre: string; usuario: string | null; avatar: string | null; texto: string; padre: string | null; hace: string }
export interface DatosTrabajo {
  id: string; autor: string; nombre: string; avatar: string | null; texto: string; hace: string; editado: boolean; fijado: boolean; fotos: string[];
  musica: string | null; lugar: string | null; rubro: { slug: string; nombre: string; corto: string; cursos: boolean } | null;
  /** Lo que no está visible lo ve solo su autor. */
  estado: "visible" | "revision" | "retirado";
  desafio: { id: string; titulo: string; gano: boolean } | null;
  /** Me gusta de otras personas, sin contar el propio. */
  gustos: number; meGusta: boolean; conocido: string | null; guardado: boolean; sigo: boolean; comentarios: DatosComentario[];
  receta: Receta | null; /** De quién es la receta que se repitió. */ origen: { id: string; nombre: string } | null; repetida: number;
  /** Qué sugerir al editar la receta. Solo en los trabajos propios. */
  guia: GuiaReceta | null;
}

export function TarjetaTrabajo({ t, yo, prioridad, abierto, alBorrar }: { t: DatosTrabajo; yo: Yo; prioridad?: boolean; abierto?: boolean; alBorrar?: () => void }) {
  const previo = recordado(t.id);
  const propio = t.autor === yo.id;
  const [meGusta, setMeGusta] = useState(previo.meGusta ?? t.meGusta);
  const [guardado, setGuardado] = useState(previo.guardado ?? t.guardado);
  const [sigo, setSigo] = useState(sigueA(t.autor) ?? t.sigo);
  const [ofrecerSeguir] = useState(!propio && !sigo);
  const [texto, setTexto] = useState(previo.texto ?? t.texto);
  const [fijado, setFijado] = useState(previo.fijado ?? t.fijado);
  const [receta, setReceta] = useState(previo.receta !== undefined ? previo.receta : t.receta);
  const [conReceta, setConReceta] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  const [aviso, setAviso] = useState("");
  const menu = useRef<HTMLDetailsElement>(null);
  const campo = useRef<HTMLInputElement>(null);

  /** Muestra el cambio al instante y lo deshace si la base lo rechaza. */
  async function cambiar(poner: (si: boolean) => void, si: boolean, enviar: () => Promise<{ error?: string }>) {
    setAviso("");
    poner(si);
    const r = await enviar().catch(() => ({ error: "Sin conexión. Probá de nuevo." }));
    if (r.error) { poner(!si); setAviso(r.error); }
  }
  const ponerGusto = (si: boolean) => { setMeGusta(si); recordar(t.id, { meGusta: si }); };
  const ponerGuardado = (si: boolean) => { setGuardado(si); recordar(t.id, { guardado: si }); };
  const ponerSigo = (si: boolean) => { setSigo(si); recordarSeguido(t.autor, si); };
  const ponerFijado = (si: boolean) => { setFijado(si); recordar(t.id, { fijado: si }); };
  const cerrarMenu = () => { if (menu.current) menu.current.open = false; };

  async function guardarTexto(e: React.FormEvent) {
    e.preventDefault();
    const nuevo = editando!.trim();
    const r = await editarTrabajo(t.id, nuevo).catch(() => ({ error: "Sin conexión. Probá de nuevo." }));
    if (r.error) return setAviso(r.error);
    setTexto(nuevo);
    recordar(t.id, { texto: nuevo });
    setEditando(null);
    setAviso("");
  }
  async function borrar() {
    cerrarMenu();
    const r = await borrarTrabajo(t.id).catch(() => ({ error: "Sin conexión. Probá de nuevo." }));
    if (r.error) setAviso(r.error);
    else alBorrar?.();
  }

  return (
    <article id={"trabajo-" + t.id} className="trabajo">
      <header>
        <Link href={"/perfil/" + t.autor}><Avatar nombre={t.nombre} foto={t.avatar} /></Link>
        <div>
          <p className="quien"><Link href={"/perfil/" + t.autor}><strong>{t.nombre}</strong></Link>
            {ofrecerSeguir && <button type="button" aria-pressed={sigo} onClick={() => cambiar(ponerSigo, !sigo, () => seguir(t.autor, !sigo))}>{sigo ? "Siguiendo" : "Seguir"}</button>}</p>
          <p>
            {t.rubro && <><Link href={"/comunidad?rubro=" + t.rubro.slug}>{t.rubro.corto}</Link> · </>}
            <time>{t.hace}</time>{(t.editado || texto !== t.texto) && " · editado"}{t.lugar && <> · {t.lugar}</>}
          </p>
        </div>
        <details className="menu" ref={menu} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget) && e.relatedTarget) cerrarMenu(); }}>
          <summary aria-label="Opciones"><Icono n="opciones" /></summary>
          {propio
            ? <div className="menu-caja">
              <button type="button" onClick={() => { cerrarMenu(); setEditando(texto); }}>Editar texto</button>
              <button type="button" onClick={() => { cerrarMenu(); setConReceta(true); }}>{receta ? "Editar receta" : "Sumar receta"}</button>
              <button type="button" onClick={() => { cerrarMenu(); void cambiar(ponerFijado, !fijado, () => fijarTrabajo(t.id, !fijado)); }}>{fijado ? "Quitar de arriba en mi perfil" : "Fijar arriba en mi perfil"}</button>
              <button type="button" className="peligro" onClick={borrar}>Eliminar trabajo</button>
            </div>
            : <div className="menu-caja"><Denunciar tipo="trabajo" id={t.id} persona={{ id: t.autor, nombre: t.nombre }} /></div>}
        </details>
      </header>
      {t.estado !== "visible" && <p className="solo-vos">{t.estado === "revision" ? "En revisión. Por ahora lo ves solo vos." : <>Lo retiramos y lo ves solo vos. El motivo está en <Link href="/ayuda/pedidos">Mis pedidos</Link>.</>}</p>}
      {t.desafio && <Link className="en-desafio" data-gano={t.desafio.gano || undefined} href={"/desafios/" + t.desafio.id}><Icono n="trofeo" t={16} />{t.desafio.gano ? "Ganó el desafío" : "Participa en"} «{t.desafio.titulo}»</Link>}
      <Fotos urls={t.fotos} alt={texto} prioridad={prioridad} alDobleToque={() => { if (!meGusta) void cambiar(ponerGusto, true, () => gustar(t.id, true)); }}>
        {t.musica && <BotonPista archivo={t.musica} />}
      </Fotos>
      <div className="trabajo-acciones">
        <button type="button" className="gusto" aria-pressed={meGusta} aria-label={meGusta ? "Quitar me gusta" : "Me gusta"} onClick={() => cambiar(ponerGusto, !meGusta, () => gustar(t.id, !meGusta))}><Icono n="corazon" t={25} lleno={meGusta} />{t.gustos + Number(meGusta) || ""}</button>
        <button type="button" aria-label="Comentar" onClick={() => campo.current?.focus()}><Icono n="comentario" t={24} /></button>
        <button type="button" aria-label="Compartir" onClick={() => setCompartiendo(true)}><Icono n="enviar" t={23} /></button>
        <button type="button" className="guardado" aria-pressed={guardado} aria-label={guardado ? "Quitar de guardados" : "Guardar"} onClick={() => cambiar(ponerGuardado, !guardado, () => guardar(t.id, !guardado))}><Icono n="guardar" t={24} lleno={guardado} /></button>
      </div>
      {t.conocido && <p className="gusta-a">Le gusta a <strong>{t.conocido}</strong>{t.gustos + Number(meGusta) > 1 && <> y <strong>{t.gustos + Number(meGusta) - 1} más</strong></>}</p>}
      {compartiendo && <Compartir trabajo={t.id} autor={t.nombre} cerrar={() => setCompartiendo(false)} />}
      {aviso && <p className="trabajo-aviso" role="status">{aviso}</p>}
      {editando !== null
        ? <form className="editar-texto" onSubmit={guardarTexto}>
          <textarea autoFocus required maxLength={800} rows={4} value={editando} onChange={(e) => setEditando(e.target.value)} aria-label="Texto del trabajo" />
          <div><button type="button" className="boton-2" onClick={() => setEditando(null)}>Cancelar</button><button className="boton">Guardar</button></div>
        </form>
        : <TextoTrabajo texto={texto} entero={abierto} />}
      {t.origen && <p className="receta-origen">Con la receta de <Link href={"/trabajo/" + t.origen.id}>{t.origen.nombre}</Link></p>}
      {receta && <VerReceta trabajo={t.id} receta={receta} repetida={t.repetida} abierta={abierto} propio={propio} guardada={guardado} guardar={() => cambiar(ponerGuardado, !guardado, () => guardar(t.id, !guardado))} />}
      {conReceta && t.guia && <EditarReceta trabajo={t.id} receta={receta} guia={t.guia} cerrar={() => setConReceta(false)} alGuardar={(r) => { setReceta(r); recordar(t.id, { receta: r }); }} />}
      {t.rubro?.cursos && !propio && <Link className="aprender" href={"/explorar?rubro=" + t.rubro.slug}>Cursos de {t.rubro.nombre.toLowerCase()}<Icono n="flecha" t={14} /></Link>}
      <Comentarios trabajo={t.id} moderar={propio} iniciales={t.comentarios} yo={yo} campo={campo} abierto={abierto} />
    </article>
  );
}

const CORTO = 180;
/** Los textos largos se muestran cortados, con "más", para no tapar el siguiente trabajo. */
function TextoTrabajo({ texto, entero }: { texto: string; entero?: boolean }) {
  const [todo, setTodo] = useState(entero || (texto.length <= CORTO && texto.split("\n").length <= 4));
  if (todo) return <p className="trabajo-texto"><TextoRico texto={texto} /></p>;
  const corte = texto.split("\n").slice(0, 4).join("\n").slice(0, CORTO).replace(/\s+\S*$/, "");
  return <p className="trabajo-texto"><TextoRico texto={corte} />… <button type="button" onClick={() => setTodo(true)}>más</button></p>;
}

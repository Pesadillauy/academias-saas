"use client";
import Link from "@/componentes/ui/Enlace";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { crearCursoArmado, ordenarRelato } from "@/acciones/armador";
import { AreaTexto, Boton, Campo, Input, MensajeError, Selector, Tarjeta } from "@/componentes/ui/basicos";
import { ORDEN_SUGERIDO } from "@/contenido/ensenar";
import { esquemaPlan, guionClase, MAX_CLASES, MAX_LISTA, MAX_PASOS, preguntasClase, renglones, textoClase, type Clase, type PreguntaQuiz } from "@/dominio/armador";
import { MODALIDADES } from "@/dominio/ficha";
import { unidades } from "@/dominio/paquete";
import { Guion } from "./Guion";
import { Preguntas } from "./Preguntas";

interface ClaseBorrador { id: string; titulo: string; objetivo: string; pasos: string; materiales: string; errores: string; practica: string; /** null = todavía son las propuestas. */ preguntas: PreguntaQuiz[] | null }
interface Borrador { titulo: string; subtitulo: string; rubro_id: string; nivel: string; modalidad: string; gratis: boolean; precio: string; moneda: string; logros: string; para_quien: string; relato: string; dudas: string[]; clases: ClaseBorrador[] }

const clase = (c: Partial<ClaseBorrador> = {}): ClaseBorrador => ({ id: crypto.randomUUID(), titulo: "", objetivo: "", pasos: "", materiales: "", errores: "", practica: "", preguntas: null, ...c });
const PASOS = ["El curso", "Las clases", "Revisar"];
const nada = () => () => {};

function leerClase(c: ClaseBorrador): Clase {
  return { titulo: c.titulo.trim(), objetivo: c.objetivo.trim(), practica: c.practica.trim(), pasos: renglones(c.pasos, MAX_PASOS).map((texto) => ({ texto })), materiales: renglones(c.materiales, MAX_LISTA), errores: renglones(c.errores, MAX_LISTA) };
}
const preguntasDe = (c: ClaseBorrador) => c.preguntas ?? preguntasClase(leerClase(c));
const leerPlan = (b: Borrador) => ({
  titulo: b.titulo, subtitulo: b.subtitulo, rubro_id: b.rubro_id, nivel: b.nivel, modalidad: b.modalidad, moneda: b.moneda, precio: b.gratis ? 0 : unidades(b.precio),
  logros: renglones(b.logros, MAX_LISTA), para_quien: renglones(b.para_quien, MAX_LISTA), clases: b.clases.map((c) => ({ ...leerClase(c), preguntas: preguntasDe(c) })),
});

interface Props { academiaId: string; rubros: { id: string; nombre: string }[]; moneda: string; ayudante: boolean }

/** Lo guardado en el dispositivo solo se puede leer en el navegador: recién ahí se dibuja. */
export function Armador(p: Props) {
  const listo = useSyncExternalStore(nada, () => true, () => false);
  return listo ? <Pasos {...p} /> : <p className="text-sm text-suave">Preparando…</p>;
}

function Pasos({ academiaId, rubros, moneda, ayudante }: Props) {
  const guardado = `armador:${academiaId}`;
  const [b, setB] = useState<Borrador>(() => {
    const vacio: Borrador = { titulo: "", subtitulo: "", rubro_id: "", nivel: "inicial", modalidad: "online", gratis: false, precio: "", moneda, logros: "", para_quien: "", relato: "", dudas: [], clases: [clase()] };
    try {
      const v = JSON.parse(localStorage.getItem(guardado) ?? "null");
      return v && Array.isArray(v.clases) && v.clases.length ? { ...vacio, ...v } : vacio;
    } catch {
      return vacio;
    }
  });
  const [paso, setPaso] = useState(0), [error, setError] = useState(""), [abierta, setAbierta] = useState(b.clases[0].id);
  const [ordenando, ordenar] = useTransition(), [creando, crear] = useTransition();
  const router = useRouter(), arriba = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => { try { localStorage.setItem(guardado, JSON.stringify(b)); } catch { /* Sin lugar o en modo privado: se sigue sin guardar. */ } }, 400);
    return () => clearTimeout(t);
  }, [b, guardado]);

  const poner = (v: Partial<Borrador>) => setB((x) => ({ ...x, ...v }));
  const ponerClase = (id: string, v: Partial<ClaseBorrador>) => setB((x) => ({ ...x, clases: x.clases.map((c) => (c.id === id ? { ...c, ...v } : c)) }));
  // Si cambian los pasos o los errores, las preguntas se vuelven a proponer.
  const ponerTexto = (id: string, k: "pasos" | "errores", v: string) => ponerClase(id, { [k]: v, preguntas: null });
  const ir = (n: number) => { setError(""); setPaso(n); arriba.current?.scrollIntoView({ block: "start" }); };
  const conDatos = b.clases.some((c) => c.titulo || c.pasos);

  function seguir() {
    const r = esquemaPlan.safeParse(leerPlan(b));
    const falla = r.success ? undefined : r.error.issues.find((i) => (i.path[0] === "clases") === (paso === 1));
    if (!falla) return ir(paso + 1);
    if (typeof falla.path[1] === "number") {
      const n = falla.path[1];
      setAbierta(b.clases[n].id);
      return setError(`Clase ${n + 1}: ${falla.message}`);
    }
    setError(falla.message);
  }
  function pedirOrden() {
    if (conDatos && !confirm("Se van a reemplazar las clases que ya escribiste. ¿Seguimos?")) return;
    setError("");
    ordenar(async () => {
      const r = await ordenarRelato({ academia_id: academiaId, rubro_id: b.rubro_id, nivel: b.nivel as "inicial", relato: b.relato }).catch(() => ({ error: "Se cortó la conexión. Probá de nuevo." }));
      if (!("curso" in r) || !r.curso) return setError(r.error ?? "Probá de nuevo.");
      const c = r.curso;
      const clases = c.clases.map((x) => clase({ titulo: x.titulo, objetivo: x.objetivo, practica: x.practica, pasos: x.pasos.map((p) => p.texto).join("\n"), materiales: x.materiales.join("\n"), errores: x.errores.join("\n") }));
      setB((x) => ({ ...x, titulo: x.titulo || c.titulo, subtitulo: x.subtitulo || c.subtitulo, logros: x.logros || c.logros.join("\n"), para_quien: x.para_quien || c.para_quien.join("\n"), dudas: c.dudas, clases }));
      setAbierta(clases[0].id);
    });
  }
  function terminar() {
    setError("");
    crear(async () => {
      const r = await crearCursoArmado(academiaId, leerPlan(b)).catch(() => ({ error: "Se cortó la conexión. Antes de probar de nuevo, fijate en Cursos si ya se creó." }));
      if (!("id" in r)) return setError(r.error);
      localStorage.removeItem(guardado);
      router.push(`/panel/cursos/${r.id}/material?nuevo=1`);
    });
  }

  return (
    <div ref={arriba} className="scroll-mt-24 space-y-5">
      <ol className="grid grid-cols-3 gap-2 text-sm">
        {PASOS.map((t, n) => (
          <li key={t} aria-current={n === paso ? "step" : undefined} className={`border-t-2 pt-2 ${n <= paso ? "border-electrico font-medium" : "border-borde text-suave"}`}>{n + 1}. {t}</li>
        ))}
      </ol>

      {paso === 0 && (
        <Tarjeta className="space-y-5 p-5 sm:p-6">
          <Campo etiqueta="¿Qué vas a enseñar?" ayuda="Poné el resultado, no el oficio. Ese va a ser el título."><Input value={b.titulo} maxLength={120} onChange={(e) => poner({ titulo: e.target.value })} placeholder="Ej: Tu primer fade bajo, parejo de los dos lados" /></Campo>
          <Campo etiqueta="Contalo en una frase (opcional)"><Input value={b.subtitulo} maxLength={200} onChange={(e) => poner({ subtitulo: e.target.value })} placeholder="Ej: De la primera línea a la terminación, con práctica corregida" /></Campo>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo etiqueta="Rubro"><Selector value={b.rubro_id} onChange={(e) => poner({ rubro_id: e.target.value })}><option value="" disabled>Elegí…</option>{rubros.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</Selector></Campo>
            <Campo etiqueta="Nivel"><Selector value={b.nivel} onChange={(e) => poner({ nivel: e.target.value })}><option value="inicial">Inicial</option><option value="intermedio">Intermedio</option><option value="avanzado">Avanzado</option></Selector></Campo>
            <Campo etiqueta="Modalidad"><Selector value={b.modalidad} onChange={(e) => poner({ modalidad: e.target.value })}>{Object.entries(MODALIDADES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</Selector></Campo>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Precio del curso completo</legend>
            {!b.gratis && (
              <div className="grid grid-cols-[1fr_7rem] gap-3">
                <Input value={b.precio} inputMode="decimal" aria-label="Precio" onChange={(e) => poner({ precio: e.target.value })} placeholder="Ej: 2.500" />
                <Selector value={b.moneda} aria-label="Moneda" onChange={(e) => poner({ moneda: e.target.value })}>{["USD", "UYU", "ARS", "MXN"].map((m) => <option key={m}>{m}</option>)}</Selector>
              </div>
            )}
            <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={b.gratis} onChange={(e) => poner({ gratis: e.target.checked })} /> Es gratis</label>
            <p className="text-xs text-suave">Lo podés cambiar antes de publicar.</p>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="¿Qué va a poder hacer al terminar? (opcional)" ayuda="Uno por renglón."><AreaTexto value={b.logros} maxLength={1700} onChange={(e) => poner({ logros: e.target.value })} placeholder={"Hacer un fade bajo completo\nCorregir una línea marcada"} /></Campo>
            <Campo etiqueta="¿Para quién es? (opcional)" ayuda="Uno por renglón."><AreaTexto value={b.para_quien} maxLength={1700} onChange={(e) => poner({ para_quien: e.target.value })} placeholder={"Empezás de cero\nYa cortás y querés mejorar"} /></Campo>
          </div>
        </Tarjeta>
      )}

      {paso === 1 && (
        <>
          {ayudante && (
            <Tarjeta className="space-y-3 p-5 sm:p-6">
              <h2 className="font-semibold">Contalo como te salga y lo ordenamos</h2>
              <p className="text-sm text-suave">Tocá el micrófono del teclado y explicá tu clase como si tuvieras al alumno enfrente: qué hacés primero, qué usás y qué errores ves siempre. Una inteligencia artificial lo separa en clases y vos corregís. No incluyas datos de tus clientes.</p>
              <AreaTexto aria-label="Tu clase, contada con tus palabras" value={b.relato} maxLength={20000} className="min-h-44" onChange={(e) => poner({ relato: e.target.value })} placeholder="Primero preparo el puesto: desinfecto la máquina, busco las guías… Después miro la cabeza y marco la primera línea…" />
              <Boton type="button" className="min-h-11" disabled={ordenando} onClick={pedirOrden}>{ordenando ? "Ordenando tus clases. Puede tardar un minuto…" : "Ordenar en clases"}</Boton>
            </Tarjeta>
          )}
          {b.dudas.length > 0 && (
            <Tarjeta className="space-y-2 p-5 text-sm">
              <h2 className="font-semibold">Para completar vos</h2>
              <ul className="list-disc space-y-1 pl-5">{b.dudas.map((d) => <li key={d}>{d}</li>)}</ul>
              <button type="button" className="min-h-11 underline" onClick={() => poner({ dudas: [] })}>Ya lo resolví</button>
            </Tarjeta>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-prose text-sm text-suave">Escribí los pasos en el orden en que trabajás. De ahí salen el texto, el guion, las preguntas y las láminas.</p>
            {!conDatos && <Boton type="button" variante="secundario" className="min-h-11" onClick={() => { const c = ORDEN_SUGERIDO.map((x) => clase(x)); poner({ clases: c }); setAbierta(c[0].id); }}>Usar un orden sugerido</Boton>}
          </div>
          {b.clases.map((c, n) => {
            const pasos = renglones(c.pasos, 99).length, abrir = abierta === c.id;
            return (
              <Tarjeta key={c.id}>
                <button type="button" aria-expanded={abrir} className="flex min-h-14 w-full items-center justify-between gap-3 px-5 py-3 text-left" onClick={() => setAbierta(abrir ? "" : c.id)}>
                  <span className="font-medium"><span className="mr-2 text-suave">{n + 1}.</span>{c.titulo || "Clase sin título"}</span>
                  <span className="shrink-0 text-sm text-suave">{!pasos ? "Sin pasos" : pasos === 1 ? "1 paso" : `${pasos} pasos`}</span>
                </button>
                {abrir && (
                  <div className="space-y-4 border-t border-borde p-5">
                    <Campo etiqueta="Título de la clase"><Input value={c.titulo} maxLength={120} onChange={(e) => ponerClase(c.id, { titulo: e.target.value })} placeholder="Ej: La primera línea" /></Campo>
                    <Campo etiqueta="¿Qué va a aprender en esta clase?"><Input value={c.objetivo} maxLength={300} onChange={(e) => ponerClase(c.id, { objetivo: e.target.value })} placeholder="Ej: Marcar la altura del fade igual de los dos lados." /></Campo>
                    <Campo etiqueta="Paso a paso" ayuda={pasos > MAX_PASOS ? `Entran ${MAX_PASOS} pasos y escribiste ${pasos}. Pasá los últimos a otra clase.` : `Un paso por renglón, hasta ${MAX_PASOS}.`}>
                      <AreaTexto value={c.pasos} maxLength={2600} className="min-h-40" onChange={(e) => ponerTexto(c.id, "pasos", e.target.value)} placeholder={"Peinar y buscar remolinos\nMarcar la línea en la nuca\nLlevarla a los costados\nComparar los dos lados en el espejo"} />
                    </Campo>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Campo etiqueta="Qué necesita tener" ayuda="Uno por renglón, hasta 8."><AreaTexto value={c.materiales} maxLength={1700} onChange={(e) => ponerClase(c.id, { materiales: e.target.value })} placeholder={"Máquina con palanca\nPeine"} /></Campo>
                      <Campo etiqueta="Errores que ves siempre" ayuda="Uno por renglón, hasta 8."><AreaTexto value={c.errores} maxLength={1700} onChange={(e) => ponerTexto(c.id, "errores", e.target.value)} placeholder={"Subir la línea de un solo lado\nApretar de más la máquina"} /></Campo>
                    </div>
                    <Campo etiqueta="¿Qué te tiene que mostrar? (opcional)" ayuda="Te lo manda en foto o video y vos lo corregís. Si lo dejás vacío, la clase no lleva práctica."><AreaTexto value={c.practica} maxLength={600} className="min-h-20" onChange={(e) => ponerClase(c.id, { practica: e.target.value })} placeholder="Ej: Marcá la línea en un modelo y mandá una foto de cada lado, a la altura de la oreja." /></Campo>
                    {b.clases.length > 1 && <button type="button" className="min-h-11 text-sm text-red-700 hover:underline" onClick={() => (!(c.titulo || c.pasos) || confirm("¿Borrar esta clase?")) && poner({ clases: b.clases.filter((x) => x.id !== c.id) })}>Borrar clase</button>}
                  </div>
                )}
              </Tarjeta>
            );
          })}
          {b.clases.length < MAX_CLASES && <Boton type="button" variante="secundario" className="min-h-11 w-full" onClick={() => { const c = clase(); poner({ clases: [...b.clases, c] }); setAbierta(c.id); }}>Sumar otra clase</Boton>}
        </>
      )}

      {paso === 2 && (
        <>
          <p className="max-w-prose text-sm text-suave">Esto armamos con lo que contaste. Leelo como si fueras estudiante: lo que no te guste se corrige acá o volviendo un paso atrás. Después de crear el curso también lo podés cambiar.</p>
          {b.clases.map((c, n) => {
            const datos = leerClase(c);
            return (
              <Tarjeta key={c.id} className="space-y-3 p-5">
                <h2 className="font-semibold">{n + 1}. {datos.titulo}</h2>
                <details><summary className="flex min-h-11 cursor-pointer items-center text-sm underline">Lo que va a leer el estudiante</summary><p className="whitespace-pre-line rounded-lg bg-stone-50 p-4 text-sm leading-relaxed">{textoClase(datos)}</p></details>
                <details><summary className="flex min-h-11 cursor-pointer items-center text-sm underline">Guion para grabar</summary><Guion tomas={guionClase(datos, n + 1)} /></details>
                <details><summary className="flex min-h-11 cursor-pointer items-center text-sm underline">Preguntas de repaso ({preguntasDe(c).length})</summary><Preguntas id={c.id} valor={preguntasDe(c)} cambiar={(p) => ponerClase(c.id, { preguntas: p })} /></details>
              </Tarjeta>
            );
          })}
        </>
      )}

      <div role="alert"><MensajeError mensaje={error} /></div>
      <div className="flex flex-wrap justify-between gap-3">
        {paso ? <Boton type="button" variante="secundario" className="min-h-11" disabled={creando} onClick={() => ir(paso - 1)}>Atrás</Boton> : <Link href="/guia-docente" target="_blank" className="inline-flex min-h-11 items-center text-sm underline">Ver la guía para docentes</Link>}
        {paso < 2 ? <Boton type="button" className="min-h-11" disabled={ordenando} onClick={seguir}>Seguir</Boton> : <Boton type="button" className="min-h-11" disabled={creando} onClick={terminar}>{creando ? "Creando…" : "Crear mi curso"}</Boton>}
      </div>
      <p className="text-xs text-suave">Lo que escribís se guarda solo en este dispositivo hasta que crees el curso.</p>
    </div>
  );
}

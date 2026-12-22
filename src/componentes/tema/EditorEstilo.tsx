"use client";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { BORDES, coloresDeLogo, FONDOS, LETRAS, paletaDe, PORTADAS, type Estilo } from "@/dominio/estilo";
import { conBase } from "@/lib/rutas";
import { CabeceraPerfil } from "./CabeceraPerfil";
import { ProveedorTema } from "./ProveedorTema";

export interface PuntoDePartida { slug: string; nombre: string; estilo: Estilo }
interface Props {
  inicial: Estilo;
  puntos: PuntoDePartida[];
  secciones: Record<string, string>;
  visibles: string[];
  nombre: string;
  detalle?: string;
  logo?: string | null;
  portada?: string | null;
  persona?: boolean;
  /** Muestra los campos para subir logo y portada en este mismo formulario. */
  conFotos?: boolean;
}
const LIMITE = 5_000_000;
type Sugerencia = NonNullable<ReturnType<typeof coloresDeLogo>>;

async function analizar(src: string): Promise<Sugerencia | null> {
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    await img.decode();
    const lado = 96, k = lado / Math.max(img.naturalWidth, img.naturalHeight);
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.max(1, Math.round(img.naturalWidth * k));
    lienzo.height = Math.max(1, Math.round(img.naturalHeight * k));
    const c = lienzo.getContext("2d", { willReadFrequently: true })!;
    c.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return coloresDeLogo(c.getImageData(0, 0, lienzo.width, lienzo.height).data);
  } catch {
    return null;
  }
}

function Opciones({ titulo, nombre, opciones, valor, cambiar }: { titulo: string; nombre: string; opciones: Record<string, string>; valor: string; cambiar: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{titulo}</legend>
      <div className="flex flex-wrap gap-2">
        {Object.entries(opciones).map(([k, t]) => (
          <label key={k} className="flex min-h-11 cursor-pointer items-center rounded-full border border-borde px-4 text-sm has-checked:border-texto has-checked:bg-texto has-checked:font-semibold has-checked:text-tinta has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-electrico">
            <input type="radio" className="sr-only" name={nombre} value={k} checked={valor === k} onChange={() => cambiar(k)} />{t}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Campos del estilo con vista previa en vivo. Va dentro de un <form>; la acción lee los campos con leerEstilo. */
export function EditorEstilo({ inicial, puntos, secciones, visibles, nombre, detalle, logo, portada, persona, conFotos }: Props) {
  const [e, setE] = useState<Estilo>({ primario: "#d4af37", secundario: "#f4f5f7", ...inicial });
  const [orden, setOrden] = useState(() => [...visibles, ...Object.keys(secciones).filter((s) => !visibles.includes(s))]);
  const [activas, setActivas] = useState(() => new Set(visibles));
  const [fotos, setFotos] = useState<{ logo?: string; portada?: string }>({});
  const [sugerencia, setSugerencia] = useState<Sugerencia | null>(null);
  const [aviso, setAviso] = useState("");
  const entradas = useRef<Record<string, HTMLInputElement | null>>({});
  const verLogo = fotos.logo ?? logo, verPortada = fotos.portada ?? portada;

  useEffect(() => {
    let vigente = true;
    if (verLogo) analizar(conBase(verLogo)).then((s) => {
      if (!vigente) return;
      setSugerencia(s);
      // La placa clara solo se decide sola con un logo recién elegido: después manda la persona.
      if (fotos.logo && s) setE((a) => ({ ...a, logo_claro: s.oscuro }));
    });
    return () => { vigente = false; };
  }, [verLogo, fotos.logo]);

  const cambiar = (c: Partial<Estilo>) => setE((a) => ({ ...a, ...c }));
  const aplicarPunto = (p: Estilo) => {
    cambiar({ ...p, logo_claro: e.logo_claro, acento: undefined });
    // El orden sugerido de cada rubro es para academias; un perfil personal conserva el suyo.
    const propias = persona ? [] : (p.secciones ?? []).filter((s) => s in secciones);
    if (propias.length) { setOrden([...propias, ...Object.keys(secciones).filter((s) => !propias.includes(s))]); setActivas(new Set(propias)); }
  };
  const mover = (i: number, d: number) => setOrden((o) => { const n = [...o]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  const elegirFoto = (campo: "logo" | "portada") => (ev: ChangeEvent<HTMLInputElement>) => {
    const archivo = ev.target.files?.[0];
    const total = Object.values(entradas.current).reduce((n, x) => n + (x?.files?.[0]?.size ?? 0), 0);
    if (archivo && (total > LIMITE || !["image/jpeg", "image/png", "image/webp"].includes(archivo.type))) {
      ev.target.value = "";
      setAviso(total > LIMITE ? "Las fotos superan los 5 MB entre las dos. Probá con una más liviana." : "Usá una imagen JPG, PNG o WebP.");
      setFotos((f) => ({ ...f, [campo]: undefined }));
      return;
    }
    setAviso("");
    setFotos((f) => { if (f[campo]) URL.revokeObjectURL(f[campo]); return { ...f, [campo]: archivo ? URL.createObjectURL(archivo) : undefined }; });
  };

  const paleta = paletaDe(e), mostradas = orden.filter((s) => activas.has(s));
  const color = (campo: "primario" | "secundario", etiqueta: string, ayuda: string) => (
    <label className="flex items-center gap-3">
      <input type="color" name={campo} value={e[campo]} onChange={(ev) => cambiar({ [campo]: ev.target.value })} className="h-12 w-14 flex-none cursor-pointer rounded-lg border border-borde p-1" />
      <span className="text-sm"><span className="font-medium">{etiqueta}</span><span className="block text-xs text-suave">{ayuda}</span></span>
    </label>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <div className="lg:order-2">
        <div className="lg:sticky lg:top-24">
          <p className="mb-2 text-sm font-medium">Así se ve</p>
          <ProveedorTema tema={e} vistaPrevia className="overflow-hidden rounded-2xl border border-borde p-3 pb-5">
            <CabeceraPerfil estilo={e} nombre={nombre} detalle={detalle} logo={verLogo} portada={verPortada} persona={persona} titulo="p" />
            <div className="mt-4 flex flex-wrap gap-2 px-3">
              <button type="button" tabIndex={-1} aria-hidden className="pointer-events-none bg-primario px-4 text-sm">{persona ? "Seguir" : "Ver curso"}</button>
            </div>
            <ul className="mt-4 space-y-2 px-3">
              {mostradas.map((s) => <li key={s} className="border border-borde bg-tarjeta px-4 py-3 text-sm"><strong className="font-display">{secciones[s]}</strong></li>)}
            </ul>
          </ProveedorTema>
        </div>
      </div>

      <div className="min-w-0 space-y-7">
        {puntos.length > 0 && (
          <div>
            <p className="text-sm font-medium">Punto de partida</p>
            <p className="mb-2 text-xs text-suave">Tocá un rubro para probar su estilo. Después cambiás lo que quieras.</p>
            <div className="flex flex-wrap gap-2">
              {puntos.map((p) => (
                <button key={p.slug} type="button" onClick={() => aplicarPunto(p.estilo)} className="flex min-h-11 items-center gap-2 rounded-full border border-borde px-4 text-sm hover:border-suave">
                  <i aria-hidden className="h-4 w-4 rounded-full" style={{ background: p.estilo.primario }} />{p.nombre}
                </button>
              ))}
            </div>
          </div>
        )}

        {conFotos && (
          <div>
            <p className="mb-2 text-sm font-medium">Logo y portada</p>
            <div className="grid grid-cols-2 gap-3">
              {(["logo", "portada"] as const).map((campo) => (
                <label key={campo} className="grid min-h-20 cursor-pointer place-items-center rounded-xl border border-dashed border-borde p-3 text-center text-sm font-medium hover:border-suave has-focus-visible:outline-2 has-focus-visible:outline-electrico">
                  {(campo === "logo" ? verLogo : verPortada) ? "Cambiar" : "Subir"} {campo}
                  <input ref={(x) => { entradas.current[campo] = x; }} type="file" name={campo} accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={elegirFoto(campo)} />
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-suave">JPG, PNG o WebP, hasta 5 MB entre las dos.</p>
            {aviso && <p role="alert" className="mt-2 text-sm text-red-700">{aviso}</p>}
          </div>
        )}

        {sugerencia && (
          <button type="button" onClick={() => cambiar({ primario: sugerencia.primario, secundario: sugerencia.secundario, acento: undefined })} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-borde px-4 text-left text-sm font-medium hover:border-suave">
            Usar los colores de {persona ? "mi foto" : "mi logo"}
            <span aria-hidden className="flex gap-1.5">{[sugerencia.primario, sugerencia.secundario].map((c) => <i key={c} className="h-6 w-6 rounded-full border border-borde" style={{ background: c }} />)}</span>
          </button>
        )}

        <div className="space-y-4">
          {color("primario", "Color principal", "Botones y portada lisa")}
          {color("secundario", "Color de detalle", "Enlaces y datos destacados")}
          {paleta && paleta.boton !== e.primario && <p className="text-xs text-suave">Tu color principal es muy oscuro para este fondo. En los botones lo aclaramos un poco para que se distinga.</p>}
          {e.acento && <input type="hidden" name="acento" value={e.acento} />}
        </div>

        <Opciones titulo="Fondo" nombre="fondo" opciones={FONDOS} valor={e.fondo ?? "carbon"} cambiar={(v) => cambiar({ fondo: v as Estilo["fondo"] })} />
        <Opciones titulo="Letra de los títulos" nombre="letra" opciones={LETRAS} valor={e.letra ?? "moderna"} cambiar={(v) => cambiar({ letra: v as Estilo["letra"] })} />
        <Opciones titulo="Esquinas" nombre="bordes" opciones={BORDES} valor={e.bordes ?? "redondo"} cambiar={(v) => cambiar({ bordes: v as Estilo["bordes"] })} />
        <Opciones titulo="Portada" nombre="tipo_portada" opciones={PORTADAS} valor={e.portada ?? "foto"} cambiar={(v) => cambiar({ portada: v as Estilo["portada"] })} />
        {!persona && verLogo && (
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" name="logo_claro" checked={!!e.logo_claro} onChange={(ev) => cambiar({ logo_claro: ev.target.checked })} className="h-5 w-5" />
            Fondo claro detrás del logo
          </label>
        )}

        <fieldset>
          <legend className="text-sm font-medium">Secciones</legend>
          <p className="mb-2 text-xs text-suave">Elegí cuáles mostrar y en qué orden.</p>
          <ul className="space-y-2">
            {orden.map((s, i) => (
              <li key={s} className="flex items-center gap-1 rounded-xl border border-borde pl-4 pr-1 text-sm">
                <label className="flex min-h-12 flex-1 items-center gap-3">
                  <input type="checkbox" className="h-5 w-5" checked={activas.has(s)} disabled={activas.size === 1 && activas.has(s)}
                    onChange={() => setActivas((a) => { const n = new Set(a); if (!n.delete(s)) n.add(s); return n; })} />
                  {secciones[s]}
                </label>
                <button type="button" aria-label={`Subir ${secciones[s]}`} disabled={!i} onClick={() => mover(i, -1)} className="h-11 w-11 disabled:opacity-25">↑</button>
                <button type="button" aria-label={`Bajar ${secciones[s]}`} disabled={i === orden.length - 1} onClick={() => mover(i, 1)} className="h-11 w-11 disabled:opacity-25">↓</button>
              </li>
            ))}
          </ul>
          {mostradas.map((s) => <input key={s} type="hidden" name="secciones" value={s} />)}
        </fieldset>
      </div>
    </div>
  );
}

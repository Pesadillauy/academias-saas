/**
 * Estilo propio de un perfil o academia: colores, letra, formas y secciones.
 * Se guarda como jsonb (academias.tema, perfiles.estilo, rubros.estilo). Lo que llega de la base
 * o de un formulario pasa siempre por normalizarEstilo. Puro, sin IO.
 */
export const FONDOS = { carbon: "Carbón", tono: "Con tu color" } as const;
export const LETRAS = { moderna: "Moderna", clasica: "Clásica", cartel: "Cartel" } as const;
export const BORDES = { redondo: "Redondeadas", suave: "Suaves", recto: "Rectas" } as const;
export const PORTADAS = { foto: "Foto", color: "Color liso" } as const;

export const SECCIONES_ACADEMIA = { cursos: "Cursos", vivos: "Próximos vivos", equipo: "Equipo", contacto: "El local" } as const;
export const SECCIONES_PERFIL = { trabajos: "Trabajos", tomas: "Tomas", cursos: "Cursos", vivos: "Vivos" } as const;

export interface Estilo {
  primario?: string;
  secundario?: string;
  acento?: string;
  fondo?: keyof typeof FONDOS;
  letra?: keyof typeof LETRAS;
  bordes?: keyof typeof BORDES;
  portada?: keyof typeof PORTADAS;
  /** Placa clara detrás del logo, para logos oscuros con fondo transparente. */
  logo_claro?: boolean;
  /** Secciones visibles, en orden. Sin definir = todas. */
  secciones?: string[];
}

const esColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const opcion = <T extends object>(opciones: T, v: unknown) => (typeof v === "string" && Object.hasOwn(opciones, v) ? (v as keyof T) : undefined);

/** Descarta todo lo que no sea válido. Nunca lanza. */
export function normalizarEstilo(v: unknown): Estilo {
  if (!v || typeof v !== "object") return {};
  const d = v as Record<string, unknown>;
  const e: Estilo = {
    primario: esColor(d.primario) ? d.primario.toLowerCase() : undefined,
    secundario: esColor(d.secundario) ? d.secundario.toLowerCase() : undefined,
    acento: esColor(d.acento) ? d.acento.toLowerCase() : undefined,
    fondo: opcion(FONDOS, d.fondo),
    letra: opcion(LETRAS, d.letra),
    bordes: opcion(BORDES, d.bordes),
    portada: opcion(PORTADAS, d.portada),
    logo_claro: d.logo_claro === true ? true : undefined,
    secciones: Array.isArray(d.secciones) ? [...new Set(d.secciones.filter((s): s is string => typeof s === "string" && /^[a-z]{1,20}$/.test(s)))] : undefined,
  };
  return Object.fromEntries(Object.entries(e).filter(([, x]) => x !== undefined)) as Estilo;
}

/** Lee los campos de EditorEstilo. */
export function leerEstilo(fd: FormData): Estilo {
  const v = (k: string) => fd.get(k);
  return normalizarEstilo({
    primario: v("primario"), secundario: v("secundario"), acento: v("acento"), fondo: v("fondo"), letra: v("letra"), bordes: v("bordes"),
    portada: v("tipo_portada"), logo_claro: v("logo_claro") === "on", secciones: fd.getAll("secciones"),
  });
}

/** Secciones a mostrar, en orden. Si no queda ninguna válida, van todas. */
export function seccionesVisibles<T extends string>(e: Estilo, todas: Record<T, string>): T[] {
  const claves = Object.keys(todas) as T[];
  const elegidas = (e.secciones ?? []).filter((s): s is T => (claves as string[]).includes(s));
  return elegidas.length ? elegidas : claves;
}

/** Punto de partida de un rubro: su estilo guardado o, si no tiene, su color. */
export function estiloDeRubro(r: { color?: string | null; estilo?: unknown }): Estilo {
  return { ...normalizarEstilo({ primario: r.color }), ...normalizarEstilo(r.estilo) };
}

// ---------------------------------------------------------------------------
// Color y contraste (WCAG 2)
// ---------------------------------------------------------------------------
type RGB = [number, number, number];
const TINTA = "#0b0c0e", LINO = "#f4f5f7", SUAVE = "#8b93a3";

const aRgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as RGB;
const aHex = (c: number[]) => "#" + c.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, "0")).join("");
/** Mezcla b sobre a. t = 0 devuelve a; t = 1 devuelve b. */
export const mezclar = (a: string, b: string, t: number) => { const x = aRgb(a), y = aRgb(b); return aHex(x.map((v, i) => v + (y[i] - v) * t)); };

function luminancia(c: string) {
  const [r, g, b] = aRgb(c).map((v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contraste(a: string, b: string) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
/** Texto que mejor se lee sobre un color: tinta o blanco, y negro puro en los tonos medios donde ninguno llega a 4,5:1. */
export function textoSobre(c: string) {
  const mejor = contraste(c, TINTA) >= contraste(c, "#ffffff") ? TINTA : "#ffffff";
  return contraste(c, mejor) >= 4.5 ? mejor : "#000000";
}

/** Aclara un color lo mínimo necesario para llegar al contraste pedido sobre un fondo oscuro. */
export function aclararHasta(color: string, fondo: string, minimo: number) {
  for (let t = 0; t < 1; t += 0.02) { const c = mezclar(color, "#ffffff", t); if (contraste(c, fondo) >= minimo) return c; }
  return "#ffffff";
}

export interface Paleta { fondo: string; tarjeta: string; borde: string; suave: string; banda: string; sobreBanda: string; boton: string; sobreBoton: string; detalle: string; acento: string; sobreAcento: string }

/** Colores finales de un estilo. Botones a 3:1 y textos a 4,5:1 como mínimo, sea cual sea el color elegido. */
export function paletaDe(e: Estilo): Paleta | null {
  if (!e.primario) return null;
  const tono = e.fondo === "tono" ? mezclar(TINTA, e.primario, 0.1) : TINTA;
  const tarjeta = e.fondo === "tono" ? mezclar("#14171d", e.primario, 0.1) : "#14171d";
  const borde = e.fondo === "tono" ? mezclar("#242933", e.primario, 0.18) : "#242933";
  const boton = aclararHasta(e.primario, tarjeta, 3);
  const acento = aclararHasta(e.acento ?? e.primario, tarjeta, 3);
  return {
    fondo: tono, tarjeta, borde,
    suave: aclararHasta(SUAVE, tarjeta, 4.5),
    banda: e.primario, sobreBanda: textoSobre(e.primario),
    boton, sobreBoton: textoSobre(boton),
    detalle: aclararHasta(e.secundario ?? e.primario, tarjeta, 4.5),
    acento, sobreAcento: textoSobre(acento),
  };
}
export const TEXTO_PERFIL = LINO;

// ---------------------------------------------------------------------------
// Colores del logo
// ---------------------------------------------------------------------------
function aHsl([r, g, b]: RGB) {
  const [x, y, z] = [r / 255, g / 255, b / 255], max = Math.max(x, y, z), min = Math.min(x, y, z), d = max - min, l = (max + min) / 2;
  const h = !d ? 0 : max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return { h: h * 60, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
}

/**
 * Saca del logo un color principal y uno de detalle (píxeles RGBA).
 * Prioriza colores vivos sobre blancos, negros y grises. `oscuro` indica un logo transparente
 * de trazo oscuro, que necesita placa clara. Devuelve null si la imagen está vacía.
 */
export function coloresDeLogo(px: ArrayLike<number>): { primario: string; secundario: string; oscuro: boolean } | null {
  const grupos = new Map<string, { n: number; suma: RGB }>();
  let opacos = 0, total = 0, luz = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    total++;
    if (px[i + 3] < 128) continue;
    opacos++;
    const c: RGB = [px[i], px[i + 1], px[i + 2]], { h, s, l } = aHsl(c);
    luz += luminancia(aHex(c));
    const gris = s < 0.18 || l < 0.1 || l > 0.94;
    const k = gris ? `g${Math.round(l * 4)}` : `c${Math.floor(((h + 15) % 360) / 30)}-${Math.floor(l * 3)}`;
    const g = grupos.get(k) ?? { n: 0, suma: [0, 0, 0] as RGB };
    g.n++; c.forEach((v, j) => (g.suma[j] += v));
    grupos.set(k, g);
  }
  if (!opacos) return null;
  const lista = [...grupos].map(([k, g]) => {
    const c = g.suma.map((v) => v / g.n) as RGB;
    return { c, hsl: aHsl(c), n: g.n, vivo: k[0] === "c" };
  });
  const vivos = lista.filter((g) => g.vivo && g.n >= opacos * 0.01).sort((a, b) => b.n * (0.3 + b.hsl.s) - a.n * (0.3 + a.hsl.s));
  const oscuro = opacos < total * 0.95 && luz / opacos < 0.12;
  // Logo en blanco y negro: principal claro neutro y detalle gris.
  if (!vivos.length) return { primario: LINO, secundario: "#b9bfca", oscuro };
  const [p] = vivos, primario = aHex(p.c);
  const distancia = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  const otro = vivos.find((g) => distancia(g.hsl.h, p.hsl.h) >= 30);
  return { primario, secundario: otro ? aHex(otro.c) : mezclar(primario, "#ffffff", 0.45), oscuro };
}

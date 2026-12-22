/**
 * Qué rubros le interesan a cada persona y cómo ordena eso lo que ve. Puro, sin IO.
 * Con cuenta los puntos viven en la base (0017_gustos.sql); sin cuenta, en una cookie del navegador.
 */
export const COOKIE_GUSTOS = "pulso_gustos";
/** Uno de cada tantos lugares es de otro rubro, para descubrir. Igual que trabajos_para_mi en la base. */
export const CADA = 5;
const MAX_RUBROS = 8, MAX_PUNTOS = 50;

/** Cuatro propios y uno de otro rubro, sin cambiar el orden dentro de cada grupo. Si un grupo se termina, sigue el otro. */
export function mezclar<T>(lista: T[], esMio: (x: T) => boolean): T[] {
  const mios = lista.filter(esMio), otros = lista.filter((x) => !esMio(x));
  if (!mios.length || !otros.length) return lista;
  const salida: T[] = [];
  while (mios.length || otros.length) {
    const tocaOtro = (salida.length + 1) % CADA === 0;
    salida.push(((tocaOtro ? otros.shift() : mios.shift()) ?? mios.shift() ?? otros.shift())!);
  }
  return salida;
}

/** Primero todos los propios y después el resto, cada grupo en su orden. En publicidad ese orden es quién paga más. */
export const primeroMios = <T>(lista: T[], esMio: (x: T) => boolean): T[] => [...lista.filter(esMio), ...lista.filter((x) => !esMio(x))];

/** "unas:3.unas-gel:1" → puntos por rubro. Descarta lo que no tenga ese formato. */
export function leerGustos(valor: string | undefined): Map<string, number> {
  const puntos = new Map<string, number>();
  for (const parte of (valor ?? "").slice(0, 800).split(".").slice(0, MAX_RUBROS)) {
    const [, slug, n] = /^([a-z0-9]+(?:-[a-z0-9]+)*):(\d{1,3})$/.exec(parte) ?? [];
    if (slug) puntos.set(slug, Math.min(Number(n), MAX_PUNTOS));
  }
  return puntos;
}

/** Suma una visita. Al llegar al tope bajan todos a la mitad: así lo reciente pesa más. */
export function sumarVista(valor: string | undefined, slug: string): string {
  const puntos = leerGustos(valor);
  puntos.set(slug, (puntos.get(slug) ?? 0) + 1);
  const tope = Math.max(...puntos.values()) > MAX_PUNTOS;
  return [...puntos].map(([s, n]) => [s, tope ? Math.floor(n / 2) : n] as const).filter(([s, n]) => n > 0 || s === slug)
    .sort((a, b) => Number(b[0] === slug) - Number(a[0] === slug) || b[1] - a[1]).slice(0, MAX_RUBROS).map(([s, n]) => `${s}:${n}`).join(".");
}

/** Los rubros que más mira. Una sola visita de paso no alcanza. */
export function rubrosDe(puntos: Map<string, number>): string[] {
  const max = Math.max(0, ...puntos.values());
  return [...puntos].filter(([, n]) => n >= 2 && n >= max / 5).sort((a, b) => b[1] - a[1]).map(([s]) => s);
}

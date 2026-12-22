/** Invitar amigos. Las reglas se aplican en la base (0030_invitaciones.sql); acá está lo que se muestra. */
export const COOKIE_INVITACION = "pulso_invitacion";
/** Marca los navegadores donde ya entró una cuenta: ahí un enlace no cuenta, para que nadie se invite solo. */
export const COOKIE_CUENTA = "pulso_cuenta";
export const PUNTOS_PERSONA = 50;
export const PUNTOS_ACADEMIA = 200;

export const codigoValido = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{10}$/.test(v);

export interface Insignia { slug: string; nombre: string; descripcion: string | null; criterio: { tipo?: string; minimo?: number } | null }

/** Las insignias de un mismo tipo son niveles: se muestra solo el más alto. Las que no tienen nivel van todas. */
export function insigniasVisibles(lista: Insignia[]): Insignia[] {
  return lista.filter((a) => !a.criterio?.tipo || !lista.some((b) => b.criterio?.tipo === a.criterio?.tipo && (b.criterio?.minimo ?? 0) > (a.criterio?.minimo ?? 0)));
}

export interface Invitacion { sumo_en: string | null; academia_en: string | null; anulada: boolean }

export function resumenInvitaciones(lista: Invitacion[]) {
  const validas = lista.filter((i) => !i.anulada);
  const personas = validas.filter((i) => i.sumo_en).length, academias = validas.filter((i) => i.academia_en).length;
  return { personas, academias, enCamino: validas.length - personas, puntos: personas * PUNTOS_PERSONA + academias * PUNTOS_ACADEMIA };
}

export const textoInvitacion = (url: string) => `Te invito a PulsoLook: mostrás tus trabajos, aprendés con cursos y seguís a gente del oficio. Crear la cuenta es gratis: ${url}`;

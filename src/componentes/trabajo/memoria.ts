/**
 * Lo que la persona cambió desde que abrió la página. Al volver atrás, Next muestra la copia anterior
 * de la pantalla: sin esto un me gusta recién dado aparecería apagado.
 */
import type { Receta } from "@/dominio/receta";
import type { DatosComentario } from "./TarjetaTrabajo";

interface Cambios { meGusta?: boolean; guardado?: boolean; texto?: string; fijado?: boolean; receta?: Receta | null; comentarios?: DatosComentario[]; sinComentarios?: string[] }
const cambios = new Map<string, Cambios>();
const seguidos = new Map<string, boolean>();

export const recordado = (id: string): Cambios => cambios.get(id) ?? {};
export const recordar = (id: string, c: Cambios) => void cambios.set(id, { ...cambios.get(id), ...c });
export const sigueA = (id: string) => seguidos.get(id);
export const recordarSeguido = (id: string, si: boolean) => void seguidos.set(id, si);

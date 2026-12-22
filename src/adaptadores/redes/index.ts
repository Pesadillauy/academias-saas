import type { Red } from "@/dominio/contenido";
import { facebook, instagram } from "./meta";
import type { AdaptadorRed } from "./tipos";

/** PulsoLook no necesita adaptador: publica en su propia base. */
export const adaptadorRed = (red: Exclude<Red, "pulsolook">): AdaptadorRed => ({ instagram, facebook })[red];
export type { AdaptadorRed, Publicacion } from "./tipos";

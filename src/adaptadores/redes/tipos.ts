import type { Canal, Red } from "@/dominio/contenido";

/** Los archivos son URLs que la red descarga: tienen que abrirse sin sesión mientras dura la publicación. */
export interface Publicacion { canal: Canal; tipo: "video" | "imagen" | "carrusel"; archivos: string[]; portada: string | null; texto: string; alt: string }
export interface AdaptadorRed {
  readonly red: Exclude<Red, "pulsolook">;
  /** false: faltan las claves de la cuenta. */
  conectada(): boolean;
  publicar(p: Publicacion): Promise<{ id: string }>;
}

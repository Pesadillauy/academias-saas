import type { Tema } from "@/componentes/tema/ProveedorTema";
import type { Modalidad } from "@/dominio/ficha";
import type { ModeloAcceso } from "@/dominio/acceso/puede-acceder";

export interface Rubro { id: string; slug: string; nombre: string; nombre_corto?: string | null; color: string | null; icono: string | null; descripcion: string | null; imagen_url?: string | null; estilo?: unknown; receta?: unknown }
export interface AcademiaResumen { id: string; slug: string; nombre: string; logo_url: string | null; portada_url: string | null; tema: Tema; verificada: boolean; tipo: "personal" | "estudio" }
export interface CursoTarjeta {
  id: string; slug: string; titulo: string; subtitulo: string | null; portada_url: string | null; nivel: "inicial" | "intermedio" | "avanzado";
  modelo_acceso: ModeloAcceso; precio_centavos: number; moneda: string; destacado: boolean; modalidad?: Modalidad | null;
  academias: Pick<AcademiaResumen, "slug" | "nombre" | "tema" | "verificada"> | null;
  rubros: Pick<Rubro, "slug" | "nombre" | "color" | "imagen_url"> | null;
}
export const NIVELES: Record<CursoTarjeta["nivel"], string> = { inicial: "Inicial", intermedio: "Intermedio", avanzado: "Avanzado" };
export const SELECT_TARJETA = "id, slug, titulo, subtitulo, portada_url, nivel, modelo_acceso, precio_centavos, moneda, destacado, modalidad:ficha->>modalidad, academias!inner(slug, nombre, tema, verificada, estado), rubros!inner(*)";

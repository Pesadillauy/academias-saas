export interface PedidoRedaccion { rubro: string; nivel: string; relato: string }
export interface ClaseRedactada { titulo: string; objetivo: string; pasos: string[]; materiales: string[]; errores: string[]; practica: string }
export interface CursoRedactado { titulo: string; subtitulo: string; logros: string[]; para_quien: string[]; clases: ClaseRedactada[]; dudas: string[] }

/** Ordena en clases lo que un docente cuenta con sus palabras. */
export interface AdaptadorRedactor {
  ordenarCurso(p: PedidoRedaccion): Promise<CursoRedactado>;
}

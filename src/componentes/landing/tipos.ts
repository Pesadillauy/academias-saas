export interface RubroLanding {
  slug: string;
  nombre: string;
  icono: string | null;
  descripcion: string | null;
  imagen: string | null;
}

export interface CursoLanding {
  id: string;
  href: string;
  titulo: string;
  academia: string;
  verificada: boolean;
  nivel: string;
  precio: string;
  rubroSlug: string;
  portada: string | null;
  /** Etiqueta puntual en lima: "NUEVO" o "EN VIVO". */
  insignia?: "NUEVO" | "EN VIVO" | "DESTACADO";
}

export interface DatosLanding {
  rubros: RubroLanding[];
  cursos: CursoLanding[];
  /** true cuando la base todavía no tiene cursos y se muestran ejemplos. */
  ejemplo: boolean;
}

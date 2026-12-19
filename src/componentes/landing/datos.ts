import "server-only";
import { precioTexto } from "@/componentes/catalogo/TarjetaCurso";
import { buscarCursos, listarRubros } from "@/lib/catalogo";
import { NIVELES } from "@/lib/tipos";
import type { CursoLanding, DatosLanding, RubroLanding } from "./tipos";

/** Rubros de respaldo si la base no responde. Los reales salen de la tabla `rubros`. */
const RUBROS_EJEMPLO: RubroLanding[] = [
  { slug: "barberia", nombre: "Barbería", icono: "tijera", descripcion: "Fades, barba y perfilado", imagen: "/landing/rubros/barberia.jpg" },
  { slug: "colorimetria", nombre: "Colorimetría", icono: "gota", descripcion: "Balayage y teoría del color", imagen: "/landing/rubros/colorimetria.jpg" },
  { slug: "unas", nombre: "Uñas", icono: "esmalte", descripcion: "Esculpidas y nail art", imagen: "/landing/rubros/unas.jpg" },
  { slug: "estetica", nombre: "Estética", icono: "brillo", descripcion: "Facial y cuidado de la piel", imagen: "/landing/rubros/estetica.jpg" },
  { slug: "peluqueria-femenina", nombre: "Peluquería", icono: "peine", descripcion: "Cortes y peinados", imagen: "/landing/rubros/peluqueria-femenina.jpg" },
];

type Ej = [rubro: string, titulo: string, academia: string, nivel: string, precio: string, insignia?: CursoLanding["insignia"]];
const CURSOS_EJEMPLO: Ej[] = [
  ["barberia", "Fade desde cero: bajo, medio y alto", "Fade Lab", "Inicial", "USD 29", "NUEVO"],
  ["barberia", "Barba y perfilado con navaja", "Fade Lab", "Intermedio", "USD 24"],
  ["barberia", "Texturas y crop francés", "Barbería Norte", "Avanzado", "Incluido en Pro", "EN VIVO"],
  ["colorimetria", "Teoría del color aplicada al salón", "Estudio Prisma", "Inicial", "Gratis"],
  ["colorimetria", "Balayage a mano alzada", "Estudio Prisma", "Intermedio", "USD 39", "EN VIVO"],
  ["colorimetria", "Correcciones de color sin miedo", "Color Lab Sur", "Avanzado", "USD 45"],
  ["unas", "Esculpidas en gel: estructura perfecta", "Nails Studio", "Inicial", "USD 25", "NUEVO"],
  ["unas", "Nail art: líneas, degradés y foil", "Nails Studio", "Intermedio", "Incluido en Pro"],
  ["unas", "Kapping y nivelación en uña natural", "Uña Club", "Inicial", "USD 19"],
  ["estetica", "Limpieza facial profunda paso a paso", "Piel Estudio", "Inicial", "USD 29"],
  ["estetica", "Diseño y laminado de cejas", "Piel Estudio", "Intermedio", "USD 22", "EN VIVO"],
  ["estetica", "Protocolos para pieles sensibles", "Dermo Lab", "Avanzado", "Incluido en Pro"],
  ["peluqueria-femenina", "Cortes en capas y bob moderno", "Salón Aurora", "Intermedio", "USD 32", "NUEVO"],
  ["peluqueria-femenina", "Brushing y ondas que duran", "Salón Aurora", "Inicial", "Gratis"],
  ["peluqueria-femenina", "Recogidos para eventos", "Studio Trenza", "Avanzado", "USD 35"],
];

function ejemplo(rubros: RubroLanding[]): DatosLanding {
  const slugs = new Set(rubros.map((r) => r.slug));
  const n: Record<string, number> = {};
  const cursos = CURSOS_EJEMPLO.filter(([r]) => slugs.has(r)).map(([rubroSlug, titulo, academia, nivel, precio, insignia], i) => ({
    id: `ej-${i}`, href: `/explorar?rubro=${rubroSlug}`, titulo, academia, verificada: i % 2 === 0, nivel, precio, rubroSlug, insignia,
    // Fotos de ejemplo (Unsplash) guardadas en public/landing/cursos.
    portada: `/landing/cursos/${rubroSlug}-${(n[rubroSlug] = (n[rubroSlug] ?? 0) + 1)}.jpg`,
  }));
  return { rubros, cursos, ejemplo: true };
}

/** Datos reales de la base; si no hay cursos publicados (o la base no responde), ejemplos verosímiles. */
export async function cargarDatosLanding(): Promise<DatosLanding> {
  try {
    const [rubrosDb, cursosDb] = await Promise.all([listarRubros(), buscarCursos({ limite: 60 })]);
    const rubros: RubroLanding[] = rubrosDb.length
      ? rubrosDb.map((r) => ({ slug: r.slug, nombre: r.nombre, icono: r.icono, descripcion: r.descripcion, imagen: r.imagen_url ?? null }))
      : RUBROS_EJEMPLO;
    if (!cursosDb.length) return ejemplo(rubros);
    const cursos: CursoLanding[] = cursosDb.map((c) => ({
      id: c.id,
      href: `/a/${c.academias?.slug}/${c.slug}`,
      titulo: c.titulo,
      academia: c.academias?.nombre ?? "",
      verificada: Boolean(c.academias?.verificada),
      nivel: NIVELES[c.nivel],
      precio: precioTexto(c),
      rubroSlug: c.rubros?.slug ?? "",
      portada: c.portada_url,
      insignia: c.destacado ? "DESTACADO" : undefined,
    }));
    return { rubros, cursos, ejemplo: false };
  } catch {
    return ejemplo(RUBROS_EJEMPLO);
  }
}

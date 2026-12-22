import "server-only";
import { MAX_TRABAJOS_CV, normalizarCurriculum, type Experiencia, type SeccionCv } from "@/dominio/curriculum";
import { enlacesRedes, type EnlaceRed } from "@/dominio/redes";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { firmarFotos } from "@/lib/trabajos";

export interface Curriculum {
  codigo: string; perfilId: string; compartido: boolean; actualizado: string;
  nombre: string; foto: string | null; titular?: string; ciudad?: string; anios: number | null; especialidades?: string; presentacion?: string; busca?: string;
  verificado: boolean; telefono?: string; correo?: string; redes: EnlaceRed[];
  experiencia: Experiencia[];
  cursos: { titulo: string; academia: string; ruta: string }[];
  certificados: { codigo: string; titulo: string; academia: string; fecha: string }[];
  trabajos: { id: string; texto: string; foto: string }[];
  recomendaciones: { id: string; texto: string; autor: string; academia: string }[];
  valoracion: { promedio: number; cantidad: number } | null;
  opiniones: { id: string; puntaje: number; texto: string; autor: string; curso: string }[];
}

/**
 * Arma el currículum con lo que la persona eligió mostrar, y nada más. Usa la clave de servicio porque quien lo abre
 * puede no tener cuenta. Si no está compartido, solo lo ve su dueño (`quien`).
 */
export async function armarCurriculum(codigo: string, quien: string | null): Promise<Curriculum | null> {
  const db = crearClienteAdmin();
  const { data: cv } = await db.from("curriculos").select("codigo,perfil_id,compartido,datos,actualizado_en").eq("codigo", codigo).maybeSingle();
  if (!cv || (!cv.compartido && cv.perfil_id !== quien)) return null;
  const id: string = cv.perfil_id, d = normalizarCurriculum(cv.datos), ve = (s: SeccionCv) => !d.ocultas.includes(s);
  const { data: p } = await db.from("perfiles").select("nombre,avatar_url,ciudad,oficio,especialidades,experiencia,bio,redes,sitio_perfil").eq("id", id).maybeSingle();
  if (!p) return null;

  const pedirTrabajos = () => {
    const base = db.from("trabajos").select("id,autor,texto,fotos").eq("autor", id).eq("estado", "visible");
    return d.trabajos.length ? base.in("id", d.trabajos) : base.order("fijado", { ascending: false, nullsFirst: false }).order("creado", { ascending: false }).limit(MAX_TRABAJOS_CV);
  };
  const [verificacion, certificados, cursos, trabajos, recomendaciones, resenas] = await Promise.all([
    db.from("red_verificacion").select("tipo").eq("perfil", id).eq("estado", "aprobada").maybeSingle(),
    ve("certificados") ? db.from("certificados").select("codigo,emitido_en,cursos(titulo),academias(nombre)").eq("perfil_id", id).order("emitido_en", { ascending: false }).returns<{ codigo: string; emitido_en: string; cursos: { titulo: string }; academias: { nombre: string } }[]>() : null,
    ve("cursos") ? db.from("cursos").select("titulo,slug,academias(nombre,slug)").eq("instructor_id", id).eq("estado", "publicado").order("publicado_en", { ascending: false }).limit(8).returns<{ titulo: string; slug: string; academias: { nombre: string; slug: string } }[]>() : null,
    ve("trabajos") ? pedirTrabajos() : null,
    ve("opiniones") ? db.from("recomendaciones").select("id,texto,perfiles!recomendaciones_autor_fkey(nombre),academias(nombre)").eq("para", id).eq("visible", true).order("creado_en", { ascending: false }).limit(6).returns<{ id: string; texto: string; perfiles: { nombre: string }; academias: { nombre: string } }[]>() : null,
    ve("opiniones") ? db.from("resenas").select("id,puntaje,texto,perfiles(nombre),cursos!inner(titulo,instructor_id,estado)").eq("cursos.instructor_id", id).eq("cursos.estado", "publicado").eq("oculta", false).order("creado_en", { ascending: false }).limit(1000).returns<{ id: string; puntaje: number; texto: string; perfiles: { nombre: string }; cursos: { titulo: string } }[]>() : null,
  ]);
  const elegidos = (trabajos?.data ?? []).toSorted((a, b) => d.trabajos.indexOf(a.id) - d.trabajos.indexOf(b.id));
  // Solo la primera foto de cada trabajo.
  const fotos = await firmarFotos(db, elegidos.map((t) => ({ id: t.id, autor: t.autor, fotos: 1 })));
  const notas = resenas?.data ?? [];
  return {
    codigo: cv.codigo, perfilId: id, compartido: cv.compartido, actualizado: cv.actualizado_en,
    nombre: p.nombre || "Miembro de PulsoLook", foto: ve("foto") && /^https:\/\//.test(p.avatar_url ?? "") ? p.avatar_url : null,
    titular: d.titular || p.oficio || undefined, ciudad: (ve("ciudad") && p.ciudad) || undefined, anios: p.experiencia, especialidades: p.especialidades || undefined,
    presentacion: d.presentacion, busca: d.busca, verificado: !!verificacion.data, telefono: d.telefono, correo: d.correo,
    // El teléfono sale solo si lo escribió para el currículum.
    redes: ve("redes") ? enlacesRedes({ ...p.redes, sitio: p.sitio_perfil }).filter((e) => e.red !== "whatsapp") : [],
    experiencia: d.experiencia,
    cursos: (cursos?.data ?? []).map((c) => ({ titulo: c.titulo, academia: c.academias.nombre, ruta: `/a/${c.academias.slug}/${c.slug}` })),
    certificados: (certificados?.data ?? []).filter((c) => !d.certificadosOcultos.includes(c.codigo)).map((c) => ({ codigo: c.codigo, titulo: c.cursos.titulo, academia: c.academias.nombre, fecha: c.emitido_en })),
    trabajos: elegidos.flatMap((t) => (fotos[t.id]?.[0] ? [{ id: t.id, texto: t.texto, foto: fotos[t.id][0] }] : [])),
    recomendaciones: (recomendaciones?.data ?? []).map((r) => ({ id: r.id, texto: r.texto, autor: r.perfiles.nombre, academia: r.academias.nombre })),
    valoracion: notas.length ? { promedio: notas.reduce((s, n) => s + n.puntaje, 0) / notas.length, cantidad: notas.length } : null,
    opiniones: notas.slice(0, 3).map((n) => ({ id: n.id, puntaje: n.puntaje, texto: n.texto, autor: n.perfiles.nombre, curso: n.cursos.titulo })),
  };
}

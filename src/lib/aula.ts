import "server-only";
import { redirect } from "next/navigation";
import type { Tema } from "@/componentes/tema/ProveedorTema";
import type { EstadoModulo, ModuloMeritos, ProgresoAlumno, Requisito } from "@/dominio/meritos/tipos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export interface FilaEstado { modulo_id: string; orden: number; estado: EstadoModulo; requisitos_total: number; requisitos_cumplidos: number }

/** Carga todo lo necesario para el aula. Redirige si no hay acceso. */
export async function cargarAula(cursoId: string) {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect(`/ingresar?siguiente=/aula/${cursoId}`);
  const uid = auth.user.id;

  const { data: curso } = await supabase
    .from("cursos")
    .select("id, slug, titulo, desbloqueo_secuencial, academia_id, academias(slug, nombre, tema)")
    .eq("id", cursoId)
    .maybeSingle();
  if (!curso) redirect("/mi-aprendizaje");
  const ac = curso.academias as unknown as { slug: string; nombre: string; tema: Tema };

  const { data: acceso } = await supabase.rpc("tiene_acceso_curso", { p_curso: cursoId });
  if (!acceso) redirect(`/a/${ac.slug}/${curso.slug}`);

  const [{ data: estados }, { data: modulos }, { data: requisitos }, { data: progreso }, { data: entregas }, { data: intentos }] = await Promise.all([
    supabase.rpc("estado_modulos", { p_curso: cursoId }),
    supabase.from("modulos").select("id, orden, titulo, es_vista_previa").eq("curso_id", cursoId).eq("publicado", true).order("orden"),
    supabase.from("requisitos_modulo").select("id, modulo_id, tipo, titulo, obligatorio, puntos, config, orden, modulos!inner(curso_id)").eq("modulos.curso_id", cursoId).order("orden"),
    supabase.from("progreso_requisitos").select("requisito_id").eq("perfil_id", uid),
    supabase.from("entregas").select("requisito_id, estado, feedback, intento, creado_en").eq("perfil_id", uid).order("intento", { ascending: false }),
    supabase.from("quiz_intentos").select("requisito_id").eq("perfil_id", uid),
  ]);

  const reqs: Requisito[] = (requisitos ?? []).map((r) => ({ id: r.id, moduloId: r.modulo_id, tipo: r.tipo, titulo: r.titulo, obligatorio: r.obligatorio, puntos: r.puntos, config: r.config ?? {} }));
  const progresoAlumno: ProgresoAlumno = {
    requisitosCumplidos: new Set((progreso ?? []).map((p) => p.requisito_id)),
    modulosCompletados: new Set((estados as FilaEstado[] | null ?? []).filter((e) => e.estado === "completado").map((e) => e.modulo_id)),
    entregas: new Map(),
    intentosQuiz: new Map(),
  };
  for (const e of entregas ?? []) if (!progresoAlumno.entregas.has(e.requisito_id)) progresoAlumno.entregas.set(e.requisito_id, { estado: e.estado, feedback: e.feedback, intento: e.intento });
  for (const i of intentos ?? []) progresoAlumno.intentosQuiz.set(i.requisito_id, (progresoAlumno.intentosQuiz.get(i.requisito_id) ?? 0) + 1);

  const mods: (ModuloMeritos & { titulo: string })[] = (modulos ?? []).map((m) => ({ id: m.id, orden: m.orden, titulo: m.titulo, esVistaPrevia: m.es_vista_previa, requisitos: reqs.filter((r) => r.moduloId === m.id) }));
  const estadoPorModulo = new Map((estados as FilaEstado[] | null ?? []).map((e) => [e.modulo_id, e]));
  return { supabase, uid, curso, academia: ac, modulos: mods, estadoPorModulo, progreso: progresoAlumno };
}

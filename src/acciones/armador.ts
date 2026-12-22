"use server";

import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { z } from "zod";
import { adaptadorRedactor } from "@/adaptadores/redactor";
import { contextoCreador } from "@/componentes/creador/contexto";
import { clasesDelRedactor, conLaminas, esquemaClase, esquemaPlan, laminasClase, modulosDelPlan, renglones, textoClase, type Clase, type Recurso } from "@/dominio/armador";
import { normalizarFicha } from "@/dominio/ficha";
import { slugificar } from "@/dominio/slug";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import { subirImagen } from "@/servicios/imagenes";
import { dibujarLamina, dibujarPlaca, type MarcaLamina } from "@/servicios/laminas";
import { borrarFotos } from "@/servicios/perfil-publico";

const SIN_PERMISO = () => "No encontramos esta clase o no sos parte del equipo del curso.";
const REINTENTAR = () => "No pudimos guardar los cambios. Probá de nuevo en un momento.";

// ---------------------------------------------------------------------------
// Armar el curso
// ---------------------------------------------------------------------------
const esquemaRelato = z.object({
  academia_id: z.guid(), rubro_id: z.guid("Elegí primero el rubro"), nivel: z.enum(["inicial", "intermedio", "avanzado"]),
  relato: z.string().trim().min(200, "Contanos un poco más: con unas diez oraciones ya podemos ordenar las clases.").max(20000, "Es muy largo. Probá contando la mitad del curso por vez."),
});

export async function ordenarRelato(entrada: z.input<typeof esquemaRelato>) {
  const r = esquemaRelato.safeParse(entrada);
  if (!r.success) return { error: r.error.issues[0].message };
  const redactor = adaptadorRedactor();
  if (!redactor) return { error: "El ayudante no está disponible. Podés completar cada clase a mano." };
  const { supabase, academias } = await contextoCreador(r.data.academia_id);
  if (!academias.some((a) => a.id === r.data.academia_id)) return { error: "No sos parte de esta academia." };
  const { data: rubro } = await supabase.from("rubros").select("nombre").eq("id", r.data.rubro_id).maybeSingle();
  if (!rubro) return { error: "Elegí primero el rubro" };
  const { data: hayCupo, error } = await supabase.rpc("reservar_redactor");
  if (error || !hayCupo) return { error: "Por hoy ya usaste el ayudante todas las veces posibles. Mañana se habilita de nuevo; mientras, podés seguir a mano." };
  try {
    const c = await redactor.ordenarCurso({ rubro: rubro.nombre, nivel: r.data.nivel, relato: r.data.relato });
    const clases = clasesDelRedactor(c.clases);
    if (!clases.length) return { error: "No encontramos pasos en lo que contaste. Sumá cómo lo hacés, en orden, y probá de nuevo." };
    return {
      curso: {
        titulo: c.titulo.trim().slice(0, 120), subtitulo: c.subtitulo.trim().slice(0, 200), clases,
        logros: renglones(c.logros.join("\n"), 8), para_quien: renglones(c.para_quien.join("\n"), 8), dudas: renglones(c.dudas.join("\n"), 4),
      },
    };
  } catch (e) {
    console.error("[redactor]", e instanceof Error ? e.message : e);
    return { error: "El ayudante no respondió. Lo que contaste sigue acá: probá de nuevo en un momento o completá las clases a mano." };
  }
}

export async function crearCursoArmado(academiaId: string, entrada: unknown) {
  const r = esquemaPlan.safeParse(entrada);
  if (!r.success) return { error: r.error.issues[0].message };
  const plan = r.data;
  const slug = slugificar(plan.titulo);
  if (!slug) return { error: "El título tiene que tener letras o números" };
  const { supabase, academias } = await contextoCreador(academiaId);
  if (!academias.some((a) => a.id === academiaId)) return { error: "No sos parte de esta academia." };
  const { data, error } = await supabase.rpc("crear_curso_armado", {
    p_academia: academiaId,
    p_curso: {
      titulo: plan.titulo, subtitulo: plan.subtitulo, slug, rubro_id: plan.rubro_id, nivel: plan.nivel, moneda: plan.moneda, precio_centavos: Math.round(plan.precio * 100),
      ficha: normalizarFicha({ modalidad: plan.modalidad, para_quien: plan.para_quien, logros: plan.logros, materiales: plan.clases.flatMap((c) => c.materiales) }),
    },
    p_modulos: modulosDelPlan(plan),
  });
  if (error || !data) {
    console.error("[armador]", error?.message);
    return { error: "No pudimos crear el curso. Lo que escribiste sigue acá: probá de nuevo en un momento." };
  }
  revalidatePath("/panel/cursos");
  return { id: data as string };
}

// ---------------------------------------------------------------------------
// Material de cada clase
// ---------------------------------------------------------------------------
type Db = Awaited<ReturnType<typeof crearClienteServidor>>;
interface CursoMarca { id: string; titulo: string; academias: { id: string; nombre: string; tema: unknown } }
interface ModuloMarca { id: string; orden: number; titulo: string; contenido_md: string | null; recursos: unknown; cursos: CursoMarca }

/** La clase, solo si quien llama es del equipo: un curso publicado lo puede leer cualquiera. */
async function claseDelEquipo(id: unknown): Promise<{ db: Db; modulo: ModuloMarca; clase: Clase | null } | null> {
  if (!z.guid().safeParse(id).success || !(await usuarioActual())) return null;
  const db = await crearClienteServidor();
  const { data } = await db.from("modulos").select("id, orden, titulo, contenido_md, recursos, cursos!inner(id, titulo, academias!inner(id, nombre, tema))").eq("id", id as string).maybeSingle();
  const modulo = data as unknown as ModuloMarca | null;
  if (!modulo || !(await db.rpc("es_staff_curso", { p_curso: modulo.cursos.id })).data) return null;
  const { data: m } = await db.from("material_modulo").select("clase").eq("modulo_id", modulo.id).maybeSingle();
  const clase = esquemaClase.safeParse(m?.clase);
  return { db, modulo, clase: clase.success ? clase.data : null };
}

const marcaDe = (c: CursoMarca): MarcaLamina => ({ academia: c.academias.nombre, curso: c.titulo, tema: c.academias.tema });

async function rehacerLaminas(db: Db, m: ModuloMarca, clase: Clase) {
  const academia = m.cursos.academias.id;
  const nuevas: Recurso[] = [];
  for (const l of laminasClase(clase)) {
    const png = await dibujarLamina(l, { numero: m.orden, titulo: clase.titulo }, marcaDe(m.cursos));
    const url = await subirImagen(db, academia, "lamina", new File([new Uint8Array(png)], "lamina.png", { type: "image/png" }), { ancho: 1080, alto: 1350 });
    if (!url) return { error: "Guardamos los pasos, pero no pudimos crear las láminas. Probá de nuevo en un momento." };
    nuevas.push({ titulo: l.titulo, url, tipo: "lamina" });
  }
  const { data, error } = await db.from("modulos").update({ recursos: conLaminas(m.recursos, nuevas) }).eq("id", m.id).select("id").maybeSingle();
  if (error || !data) return { error: REINTENTAR() };
  const viejas = (Array.isArray(m.recursos) ? (m.recursos as Recurso[]) : []).filter((r) => r?.tipo === "lamina").map((r) => r.url);
  await borrarFotos(db, academia, viejas);
  revalidatePath(`/panel/cursos/${m.cursos.id}/material`);
  return { laminas: nuevas };
}

export async function hacerLaminas(moduloId: string) {
  const c = await claseDelEquipo(moduloId);
  if (!c?.clase) return { error: SIN_PERMISO() };
  return rehacerLaminas(c.db, c.modulo, c.clase);
}

export async function guardarMaterial(moduloId: string, entrada: unknown) {
  const c = await claseDelEquipo(moduloId);
  if (!c) return { error: SIN_PERMISO() };
  const r = esquemaClase.safeParse(entrada);
  if (!r.success) return { error: r.error.issues[0].message };
  // Solo fotos subidas a la carpeta de esta academia.
  const carpeta = c.db.storage.from("publico").getPublicUrl(`${c.modulo.cursos.academias.id}/`).data.publicUrl;
  const clase = { ...r.data, titulo: c.modulo.titulo, pasos: r.data.pasos.map((p) => (p.foto?.startsWith(carpeta) && !p.foto.includes("..") ? p : { texto: p.texto })) };
  const { error } = await c.db.from("material_modulo").upsert({ modulo_id: moduloId, clase, actualizado_en: new Date().toISOString() });
  if (error) return { error: REINTENTAR() };
  // Si el docente ya cambió el texto de la clase desde el editor, no se lo pisamos.
  if (!c.modulo.contenido_md || (c.clase && c.modulo.contenido_md === textoClase(c.clase))) {
    const { error: e } = await c.db.from("modulos").update({ contenido_md: textoClase(clase), ...(clase.objetivo && { descripcion: clase.objetivo }) }).eq("id", moduloId);
    if (e) return { error: REINTENTAR() };
  }
  return rehacerLaminas(c.db, c.modulo, clase);
}

const FOTO_MAL = () => "No pudimos guardar la foto. Usá JPG, PNG o WebP de hasta 5 MB.";

export async function subirFotoPaso(fd: FormData) {
  const c = await claseDelEquipo(fd.get("modulo_id")), archivo = fd.get("foto");
  if (!c) return { error: SIN_PERMISO() };
  const url = archivo instanceof File ? await subirImagen(c.db, c.modulo.cursos.academias.id, "paso", archivo, { ancho: 1200, alto: 1200, entera: true }) : null;
  return url ? { url } : { error: FOTO_MAL() };
}

// ---------------------------------------------------------------------------
// Portada y placa del curso
// ---------------------------------------------------------------------------
async function cursoDelEquipo(id: unknown) {
  if (!z.guid().safeParse(id).success || !(await usuarioActual())) return null;
  const db = await crearClienteServidor();
  if (!(await db.rpc("es_staff_curso", { p_curso: id })).data) return null;
  const { data } = await db.from("cursos").select("id, titulo, subtitulo, portada_url, ficha, rubros(*), academias!inner(id, nombre, tema)").eq("id", id as string).maybeSingle();
  return data && { db, curso: data as unknown as CursoMarca & { subtitulo: string | null; portada_url: string | null; ficha: unknown; rubros: { imagen_url?: string | null } | null } };
}

export async function guardarPortada(fd: FormData) {
  const c = await cursoDelEquipo(fd.get("curso_id")), archivo = fd.get("foto");
  if (!c) return { error: SIN_PERMISO() };
  const url = archivo instanceof File ? await subirImagen(c.db, c.curso.academias.id, "curso", archivo, { ancho: 1600, alto: 1000 }) : null;
  if (!url) return { error: FOTO_MAL() };
  const { data, error } = await c.db.from("cursos").update({ portada_url: url }).eq("id", c.curso.id).select("id").maybeSingle();
  if (error || !data) return { error: REINTENTAR() };
  revalidatePath(`/panel/cursos/${c.curso.id}`, "layout");
  return { url };
}

export async function crearPlaca(cursoId: string) {
  const c = await cursoDelEquipo(cursoId);
  if (!c) return { error: SIN_PERMISO() };
  try {
    const png = await dibujarPlaca({ subtitulo: c.curso.subtitulo, logros: normalizarFicha(c.curso.ficha).logros, portada: c.curso.portada_url, respaldo: c.curso.rubros?.imagen_url ?? null }, marcaDe(c.curso));
    return { imagen: `data:image/jpeg;base64,${(await sharp(png).jpeg({ quality: 88 }).toBuffer()).toString("base64")}` };
  } catch (e) {
    console.error("[placa]", e instanceof Error ? e.message : e);
    return { error: "No pudimos crear la placa. Probá de nuevo en un momento." };
  }
}

"use server";

import { beneficios,unidades } from "@/dominio/paquete";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { hayReparto } from "@/adaptadores/reparto";
import { adaptadorVivo, hayProveedorVivo } from "@/adaptadores/vivo";
import { estiloDeRubro, leerEstilo } from "@/dominio/estilo";
import { leerFicha } from "@/dominio/ficha";
import { TIPOS_CUENTA } from "@/dominio/retiros";
import { slugificar } from "@/dominio/slug";
import { normalizarVendedor } from "@/dominio/vendedor";
import { capacidadSala, capacidadVivo } from "@/dominio/planes/limites";
import { contextoConAcademia, contextoCreador } from "@/componentes/creador/contexto";
import { env } from "@/lib/env";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { avisar } from "@/servicios/correo";
import { subirImagen } from "@/servicios/imagenes";
import { borrarFotos, leerFormularioRedes } from "@/servicios/perfil-publico";

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
const texto = (max = 200) => z.string().trim().max(max);
const opcional = (max = 2000) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : null));
const urlOpcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\//.test(v), "La URL debe empezar con http:// o https://");

function datos(fd: FormData) {
  return Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
}

/** Redirige a la misma página con ?error= (patrón simple para mostrar errores). */
function fallar(ruta: string, mensaje: string): never {
  const sep = ruta.includes("?") ? "&" : "?";
  redirect(`${ruta}${sep}error=${encodeURIComponent(mensaje)}`);
}

function validar<T extends z.ZodType>(esquema: T, fd: FormData, ruta: string): z.infer<T> {
  const r = esquema.safeParse(datos(fd));
  if (!r.success) fallar(ruta, r.error.issues[0]?.message ?? "Datos inválidos");
  return r.data;
}

function traducirError(mensaje: string) {
  if (mensaje.includes("duplicate key") && mensaje.includes("slug")) return "Ese identificador (slug) ya está en uso. Probá con otro.";
  if (mensaje.includes("row-level security")) return "No tenés permiso para hacer esto.";
  return mensaje;
}

// ---------------------------------------------------------------------------
// Academias
// ---------------------------------------------------------------------------
const esquemaAcademia = z.object({
  nombre: texto(80).min(2, "El nombre es muy corto"),
  slug: z.string().trim().optional(),
  descripcion: opcional(1000),
});

export async function crearAcademia(fd: FormData) {
  const ruta = "/panel/academia/nueva";
  const d = validar(esquemaAcademia, fd, ruta);
  const { supabase, usuario } = await contextoCreador();
  const slug = slugificar(d.slug || d.nombre);
  if (!slug) fallar(ruta, "El identificador no es válido");
  if (fd.get("acepta_mandato") !== "on") fallar(ruta, "Para vender tenés que aceptar el mandato de cobranza");

  const { data: plan } = await supabase.from("planes").select("id").eq("slug", "creador-gratis").single();
  if (!plan) fallar(ruta, "No está configurado el plan gratuito de creador");

  const rubros = fd.getAll("rubros").filter((v): v is string => typeof v === "string" && v.length > 0);
  // Arranca con el estilo de su primer rubro. Se cambia desde Marca.
  const { data: rubro } = rubros.length ? await supabase.from("rubros").select("*").in("id", rubros).order("orden").limit(1).maybeSingle() : { data: null };

  const { data: academia, error } = await supabase
    .from("academias")
    .insert({ nombre: d.nombre, slug, descripcion: d.descripcion, propietario_id: usuario.id, plan_id: plan.id, tema: rubro ? estiloDeRubro(rubro) : {} })
    .select("id")
    .single();
  if (error || !academia) fallar(ruta, traducirError(error?.message ?? "No se pudo crear la academia"));

  if (rubros.length) {
    const { error: e2 } = await supabase.from("academias_rubros").insert(rubros.map((rubro_id) => ({ academia_id: academia.id, rubro_id })));
    if (e2) fallar(`/panel?academia=${academia.id}`, traducirError(e2.message));
  }
  // Si la base todavía no tiene el Founder Pass, la academia se crea igual y se puede activar desde el panel.
  const pase = env.FOUNDER_PASS === "1" && (await activarPase(supabase, academia.id, d.nombre, usuario.id));
  revalidatePath("/panel");
  redirect(`/panel?academia=${academia.id}${pase ? `&ok=${encodeURIComponent("Academia creada con Founder Pass")}` : ""}`);
}

async function activarPase(supabase: Awaited<ReturnType<typeof crearClienteServidor>>, academiaId: string, nombre: string, usuarioId: string) {
  const { data: fin, error } = await supabase.rpc("activar_pase_fundador", { p_academia: academiaId });
  if (error || !fin) return false;
  const hasta = new Date(fin as string).toLocaleDateString("es-UY", { dateStyle: "long", timeZone: "America/Montevideo" });
  after(() => avisar(usuarioId, `fundador-${academiaId}`, { tipo: "fundador", academia: nombre, hasta, ruta: `/panel?academia=${academiaId}` }));
  return true;
}

export async function activarFounderPass(fd: FormData) {
  const { supabase, usuario, academia } = await contextoConAcademia(String(fd.get("academia_id") ?? ""));
  const ruta = `/panel?academia=${academia.id}`;
  if (env.FOUNDER_PASS !== "1" || !(await activarPase(supabase, academia.id, academia.nombre, usuario.id))) fallar(ruta, "No pudimos activar el Founder Pass. Probá de nuevo en unos minutos.");
  revalidatePath("/panel");
  redirect(`${ruta}&ok=${encodeURIComponent("Founder Pass activado")}`);
}

export async function guardarMarca(fd: FormData) {
  const { supabase, academia } = await contextoConAcademia(String(fd.get("academia_id") ?? ""));
  if (academia.id !== fd.get("academia_id")) redirect("/panel");
  const ruta = `/panel/academia/${academia.id}/marca`;
  if (academia.rol !== "propietario") fallar(ruta, "Solo quien es propietario de la academia puede cambiar su estilo");
  const d = validar(z.object({ descripcion: opcional(1000) }), fd, ruta);
  const tema = leerEstilo(fd);
  if (!tema.primario) fallar(ruta, "Elegí un color principal");

  const fotos: { logo_url?: string; portada_url?: string } = {};
  for (const [campo, columna, medida] of [["logo", "logo_url", { ancho: 480, alto: 480, entera: true }], ["portada", "portada_url", { ancho: 1600, alto: 640 }]] as const) {
    const archivo = fd.get(campo);
    if (!(archivo instanceof File) || !archivo.size) continue;
    const url = await subirImagen(supabase, academia.id, campo, archivo, medida);
    if (!url) fallar(ruta, "No pudimos guardar la foto. Usá JPG, PNG o WebP de hasta 5 MB.");
    fotos[columna] = url;
  }
  const { error } = await supabase.from("academias").update({ tema, descripcion: d.descripcion, ...fotos }).eq("id", academia.id).select("id").single();
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath("/", "layout");
  redirect(`${ruta}?ok=${encodeURIComponent("Estilo guardado. Ya se ve en tu vitrina.")}`);
}

export async function guardarRedesAcademia(fd: FormData) {
  const { supabase, academia } = await contextoConAcademia(String(fd.get("academia_id") ?? ""));
  if (academia.id !== fd.get("academia_id")) redirect("/panel");
  const ruta = `/panel/academia/${academia.id}/redes`;
  if (academia.rol !== "propietario") fallar(ruta, "Solo quien es propietario de la academia puede cambiar sus redes y su local");
  const { data: antes, error: sinColumna } = await supabase.from("academias").select("local_fisico").eq("id", academia.id).single();
  if (sinColumna) fallar(ruta, "Todavía no se puede guardar. Volvé a intentarlo en unos minutos.");
  const r = await leerFormularioRedes(supabase, academia.id, fd, antes.local_fisico);
  if ("error" in r) fallar(ruta, r.error);
  const { error } = await supabase.from("academias").update({ redes: r.redes, local_fisico: r.local }).eq("id", academia.id).select("id").single();
  if (error) fallar(ruta, traducirError(error.message));
  await borrarFotos(supabase, academia.id, r.sobrantes);
  revalidatePath("/", "layout");
  redirect(`${ruta}?ok=${encodeURIComponent("Guardado. Ya se ve en tu vitrina.")}`);
}

export async function guardarVendedor(fd: FormData) {
  const { supabase, academia } = await contextoConAcademia(String(fd.get("academia_id") ?? ""));
  if (academia.id !== fd.get("academia_id")) redirect("/panel");
  const ruta = `/panel/academia/${academia.id}/vendedor`;
  if (academia.rol !== "propietario") fallar(ruta, "Solo quien es propietario de la academia puede cambiar estos datos");
  const datos = normalizarVendedor(Object.fromEntries(fd));
  if (!datos) fallar(ruta, "Revisá los datos: hacen falta los cuatro, con un correo válido");
  const { error } = await supabase.from("academias").update({ datos_vendedor: datos }).eq("id", academia.id).select("id").single();
  if (error) fallar(ruta, "No pudimos guardar los datos. Volvé a intentarlo en unos minutos.");
  revalidatePath("/", "layout");
  redirect(`${ruta}?ok=${encodeURIComponent("Guardado. Ya se ve en tus cursos y mentorías.")}`);
}

// ---------------------------------------------------------------------------
// Cursos
// ---------------------------------------------------------------------------
const esquemaCurso = z.object({
  titulo: texto(120).min(3, "El título es muy corto"),
  slug: z.string().trim().optional(),
  subtitulo: opcional(200),
  descripcion: opcional(5000),
  rubro_id: z.string().uuid("Elegí un rubro"),
  categoria_id: z.string().optional().transform((v) => (v ? v : null)),
  nivel: z.enum(["inicial", "intermedio", "avanzado"]),
  modelo_acceso: z.enum(["gratis", "pago_unico", "suscripcion", "pago_unico_o_suscripcion"]),
  precio: z.string().default("").transform(unidades).refine(v=>Number.isFinite(v)&&v<=999999999,"Revisá el precio. Ejemplo válido: 20.000,00"),
  beneficios_compra:z.string().default("").transform(beneficios).refine(lista=>lista.length<=12&&lista.every(t=>t.length<=150),"Agregá hasta 12 beneficios de 150 caracteres cada uno."),
  avance:z.enum(["libre","secuencial"]).default("secuencial"),
  moneda: z.enum(["USD", "UYU", "ARS", "MXN"]),
  portada_url: urlOpcional,
});

function filaCurso(d: z.infer<typeof esquemaCurso>) {
  const precio_centavos = d.modelo_acceso === "gratis" || d.modelo_acceso === "suscripcion" ? 0 : Math.round(d.precio * 100);
  return {
    titulo: d.titulo,
    slug: slugificar(d.slug || d.titulo),
    subtitulo: d.subtitulo,
    descripcion: d.descripcion,
    rubro_id: d.rubro_id,
    categoria_id: d.categoria_id,
    nivel: d.nivel,
    modelo_acceso: d.modelo_acceso,
    beneficios_compra:precio_centavos>0?d.beneficios_compra:[],
    desbloqueo_secuencial:d.avance==="secuencial",
    precio_centavos,
    moneda: d.moneda,
    portada_url: d.portada_url,
  };
}

export async function crearCurso(fd: FormData) {
  const academiaId = String(fd.get("academia_id") ?? "");
  const ruta = `/panel/cursos/nuevo?academia=${academiaId}`;
  const d = validar(esquemaCurso, fd, ruta);
  const fila = filaCurso(d);
  if ((d.modelo_acceso === "pago_unico" || d.modelo_acceso === "pago_unico_o_suscripcion") && fila.precio_centavos <= 0) {
    fallar(ruta, "Un curso pago necesita un precio mayor a 0");
  }
  const { supabase, usuario } = await contextoCreador(academiaId);
  const { data, error } = await supabase
    .from("cursos")
    .insert({ ...fila, academia_id: academiaId, instructor_id: usuario.id, estado: "borrador" })
    .select("id")
    .single();
  if (error || !data) fallar(ruta, traducirError(error?.message ?? "No se pudo crear el curso"));
  revalidatePath("/panel/cursos");
  redirect(`/panel/cursos/${data.id}`);
}

export async function actualizarCurso(fd: FormData) {
  const id = String(fd.get("curso_id") ?? "");
  const ruta = `/panel/cursos/${id}`;
  const d = validar(esquemaCurso, fd, ruta);
  const fila = filaCurso(d);
  if ((d.modelo_acceso === "pago_unico" || d.modelo_acceso === "pago_unico_o_suscripcion") && fila.precio_centavos <= 0) {
    fallar(ruta, "Un curso pago necesita un precio mayor a 0");
  }
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("cursos").update(fila).eq("id", id);
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath(ruta);
  redirect(`${ruta}?ok=${encodeURIComponent("Curso guardado")}`);
}

export async function guardarFicha(fd: FormData) {
  const id = String(fd.get("curso_id") ?? "");
  const ruta = `/panel/cursos/${id}`;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("cursos").update({ ficha: leerFicha(fd) }).eq("id", id).select("id").maybeSingle();
  if (error || !data) fallar(ruta, traducirError(error?.message ?? "No pudimos guardar la ficha"));
  revalidatePath(ruta);
  redirect(`${ruta}?ok=${encodeURIComponent("Ficha guardada")}`);
}

export async function publicarCurso(fd: FormData) {
  const id = String(fd.get("curso_id") ?? "");
  const ruta = `/panel/cursos/${id}`;
  const supabase = await crearClienteServidor();
  const { data: curso } = await supabase.from("cursos").select("id, academias(verificada)").eq("id", id).single();
  if (!curso) fallar(ruta, "Curso no encontrado");
  const { count } = await supabase.from("modulos").select("id", { count: "exact", head: true }).eq("curso_id", id);
  if (!count) fallar(ruta, "Agregá al menos un módulo antes de publicar");

  const verificada = (curso.academias as unknown as { verificada: boolean } | null)?.verificada ?? false;
  const estado = verificada ? "publicado" : "en_revision";
  const { error } = await supabase.from("cursos").update({ estado }).eq("id", id);
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath(ruta);
  revalidatePath("/panel/cursos");
  redirect(`${ruta}?ok=${encodeURIComponent(verificada ? "¡Curso publicado!" : "Enviado a revisión del equipo")}`);
}

export async function despublicarCurso(fd: FormData) {
  const id = String(fd.get("curso_id") ?? "");
  const ruta = `/panel/cursos/${id}`;
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("cursos").update({ estado: "borrador" }).eq("id", id);
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath(ruta);
  redirect(`${ruta}?ok=${encodeURIComponent("El curso volvió a borrador")}`);
}

// ---------------------------------------------------------------------------
// Módulos
// ---------------------------------------------------------------------------
const esquemaModulo = z.object({
  curso_id: z.string().uuid(),
  titulo: texto(120).min(2, "El título del módulo es muy corto"),
  descripcion: opcional(2000),
  contenido_md: opcional(20000),
  video_url: urlOpcional,
  es_vista_previa: z.string().optional().transform((v) => v === "on"),
});

async function videoDesdeUrl(supabase: Awaited<ReturnType<typeof crearClienteServidor>>, academiaId: string, url: string, ruta: string) {
  const { data, error } = await supabase
    .from("video_assets")
    .insert({ academia_id: academiaId, proveedor: "demo", playback_id: url, estado: "listo" })
    .select("id")
    .single();
  if (error || !data) fallar(ruta, traducirError(error?.message ?? "No se pudo guardar el video"));
  return data.id as string;
}

export async function actualizarModulo(fd: FormData) {
  const cursoId = String(fd.get("curso_id") ?? "");
  const moduloId = String(fd.get("modulo_id") ?? "");
  const ruta = `/panel/cursos/${cursoId}`;
  const { video_url, titulo, descripcion, contenido_md, es_vista_previa } = validar(esquemaModulo, fd, ruta);
  const supabase = await crearClienteServidor();
  const { data: curso } = await supabase.from("cursos").select("academia_id").eq("id", cursoId).single();
  if (!curso) fallar(ruta, "Curso no encontrado");
  const video = video_url ? { video_asset_id: await videoDesdeUrl(supabase, curso.academia_id, video_url, ruta) } : {};
  const { data, error } = await supabase.from("modulos").update({ titulo, descripcion, contenido_md, es_vista_previa, ...video }).eq("id", moduloId).eq("curso_id", cursoId).select("id").maybeSingle();
  if (error || !data) fallar(ruta, traducirError(error?.message ?? "No se pudo guardar el módulo"));
  revalidatePath(ruta);
  redirect(`${ruta}?ok=${encodeURIComponent("Módulo guardado")}#modulo-${moduloId}`);
}

/** Intercambia el orden con el módulo vecino en una sola sentencia (la unicidad de orden se verifica al final). */
export async function moverModulo(fd: FormData) {
  const cursoId = String(fd.get("curso_id") ?? "");
  const moduloId = String(fd.get("modulo_id") ?? "");
  const ruta = `/panel/cursos/${cursoId}`;
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("mover_modulo", { p_modulo: moduloId, p_subir: fd.get("hacia") === "arriba" });
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath(ruta);
  redirect(`${ruta}#modulo-${moduloId}`);
}

export async function crearModulo(fd: FormData) {
  const cursoId = String(fd.get("curso_id") ?? "");
  const ruta = `/panel/cursos/${cursoId}`;
  const d = validar(esquemaModulo, fd, ruta);
  const supabase = await crearClienteServidor();

  const { data: curso } = await supabase.from("cursos").select("academia_id").eq("id", d.curso_id).single();
  if (!curso) fallar(ruta, "Curso no encontrado");

  const { data: ultimo } = await supabase.from("modulos").select("orden").eq("curso_id", d.curso_id).order("orden", { ascending: false }).limit(1).maybeSingle();
  const orden = (ultimo?.orden ?? 0) + 1;

  const video_asset_id = d.video_url ? await videoDesdeUrl(supabase, curso.academia_id, d.video_url, ruta) : null;

  const { error } = await supabase.from("modulos").insert({
    curso_id: d.curso_id,
    orden,
    titulo: d.titulo,
    descripcion: d.descripcion,
    contenido_md: d.contenido_md,
    es_vista_previa: d.es_vista_previa,
    video_asset_id,
  });
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath(ruta);
  redirect(`${ruta}?ok=${encodeURIComponent("Módulo agregado")}#modulos`);
}

export async function eliminarModulo(fd: FormData) {
  const cursoId = String(fd.get("curso_id") ?? "");
  const moduloId = String(fd.get("modulo_id") ?? "");
  const ruta = `/panel/cursos/${cursoId}`;
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("modulos").delete().eq("id", moduloId).eq("curso_id", cursoId);
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath(ruta);
  redirect(`${ruta}?ok=${encodeURIComponent("Módulo eliminado")}#modulos`);
}

// ---------------------------------------------------------------------------
// Requisitos y quiz
// ---------------------------------------------------------------------------
const numOpcional = z
  .string()
  .optional()
  .transform((v) => (v ? Number(v) : undefined))
  .refine((v) => v === undefined || (Number.isFinite(v) && v >= 0), "Número inválido");

const esquemaRequisito = z.object({
  curso_id: z.string().uuid(),
  modulo_id: z.string().uuid(),
  tipo: z.enum(["quiz", "entrega_multimedia", "asistencia_vivo", "revision_docente"]),
  titulo: texto(120).min(2, "Poné un título al requisito"),
  puntos: z.coerce.number().int().min(0).max(1000).default(10),
  obligatorio: z.string().optional().transform((v) => v === "on"),
  puntaje_minimo: numOpcional,
  intentos_max: numOpcional,
  instrucciones: opcional(2000),
  minutos_minimos: numOpcional,
});

export async function crearRequisito(fd: FormData) {
  const cursoId = String(fd.get("curso_id") ?? "");
  const ruta = `/panel/cursos/${cursoId}`;
  const d = validar(esquemaRequisito, fd, ruta);
  let config: Record<string, unknown> = {};
  if (d.tipo === "quiz") config = { puntaje_minimo: d.puntaje_minimo ?? 70, ...(d.intentos_max ? { intentos_max: d.intentos_max } : {}) };
  if (d.tipo === "entrega_multimedia") config = { instrucciones: d.instrucciones, tipos: ["image", "video"], max_archivos: 5 };
  if (d.tipo === "asistencia_vivo") config = { minutos_minimos: d.minutos_minimos ?? 30 };
  if (d.tipo === "revision_docente") config = { instrucciones: d.instrucciones };

  const supabase = await crearClienteServidor();
  const { error } = await supabase
    .from("requisitos_modulo")
    .insert({ modulo_id: d.modulo_id, tipo: d.tipo, titulo: d.titulo, puntos: d.puntos, obligatorio: d.obligatorio, config });
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath(ruta);
  redirect(`${ruta}?ok=${encodeURIComponent("Requisito agregado")}#modulo-${d.modulo_id}`);
}

export async function eliminarRequisito(fd: FormData) {
  const cursoId = String(fd.get("curso_id") ?? "");
  const ruta = `/panel/cursos/${cursoId}`;
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("requisitos_modulo").delete().eq("id", String(fd.get("requisito_id") ?? ""));
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath(ruta);
  redirect(`${ruta}#modulos`);
}

const esquemaPregunta = z.object({
  curso_id: z.string().uuid(),
  requisito_id: z.string().uuid(),
  enunciado: texto(500).min(3, "Escribí la pregunta"),
  opciones: z.string().trim().min(1, "Agregá opciones"),
  correctas: z.string().trim().min(1, "Indicá cuál es la correcta"),
});

export async function crearPregunta(fd: FormData) {
  const cursoId = String(fd.get("curso_id") ?? "");
  const ruta = `/panel/cursos/${cursoId}`;
  const d = validar(esquemaPregunta, fd, ruta);

  // Formato: una opción por línea, "a) texto"
  const opciones = d.opciones
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l, i) => {
      const m = l.match(/^([a-zA-Z0-9]+)[).:-]\s*(.+)$/);
      return m ? { id: m[1].toLowerCase(), texto: m[2] } : { id: String.fromCharCode(97 + i), texto: l };
    });
  if (opciones.length < 2) fallar(ruta, "Una pregunta necesita al menos 2 opciones");
  const ids = new Set(opciones.map((o) => o.id));
  const correctas = d.correctas.split(/[,\s]+/).map((c) => c.trim().toLowerCase()).filter(Boolean);
  if (!correctas.length || correctas.some((c) => !ids.has(c))) fallar(ruta, `Las correctas deben ser ids de opción (${[...ids].join(", ")})`);

  const supabase = await crearClienteServidor();
  const { count } = await supabase.from("quiz_preguntas").select("id", { count: "exact", head: true }).eq("requisito_id", d.requisito_id);
  const { data: pregunta, error } = await supabase
    .from("quiz_preguntas")
    .insert({ requisito_id: d.requisito_id, enunciado: d.enunciado, opciones, tipo: correctas.length > 1 ? "multiple" : "unica", orden: (count ?? 0) + 1 })
    .select("id")
    .single();
  if (error || !pregunta) fallar(ruta, traducirError(error?.message ?? "No se pudo crear la pregunta"));
  const { error: e2 } = await supabase.from("quiz_claves").insert({ pregunta_id: pregunta.id, correctas });
  if (e2) fallar(ruta, traducirError(e2.message));
  revalidatePath(ruta);
  redirect(`${ruta}?ok=${encodeURIComponent("Pregunta agregada")}#req-${d.requisito_id}`);
}

// ---------------------------------------------------------------------------
// Revisión de entregas
// ---------------------------------------------------------------------------
const esquemaRevision = z.object({
  entrega_id: z.string().uuid(),
  estado: z.enum(["aprobado", "rehacer"]),
  feedback: opcional(4000),
  calificacion: z.string().optional().transform((v) => (v ? Number(v) : null)),
  academia_id: z.string().optional(),
});

export async function revisarEntrega(fd: FormData) {
  const academia = String(fd.get("academia_id") ?? "");
  const ruta = `/panel/entregas${academia ? `?academia=${academia}` : ""}`;
  const d = validar(esquemaRevision, fd, ruta);
  if (d.estado === "rehacer" && !d.feedback) fallar(ruta, "Para pedir que lo rehaga, dejá un comentario explicando qué mejorar");
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("revisar_entrega", {
    p_entrega: d.entrega_id,
    p_estado: d.estado,
    p_feedback: d.feedback,
    p_calificacion: d.calificacion,
  });
  if (error) fallar(ruta, traducirError(error.message));
  after(() => avisarRevision(d.entrega_id));
  revalidatePath("/panel/entregas");
  revalidatePath("/panel");
  const sep = ruta.includes("?") ? "&" : "?";
  redirect(`${ruta}${sep}ok=${encodeURIComponent(d.estado === "aprobado" ? "Entrega aprobada" : "Se pidió rehacer la entrega")}`);
}

async function avisarRevision(entregaId: string) {
  const { data: e } = await crearClienteAdmin().from("entregas").select("perfil_id, estado, feedback, requisitos_modulo(titulo, modulo_id, modulos(curso_id))").eq("id", entregaId).single();
  if (!e) return;
  const r = e.requisitos_modulo as unknown as { titulo: string; modulo_id: string; modulos: { curso_id: string } };
  await avisar(e.perfil_id, `entrega-${entregaId}`, { tipo: "entrega", aprobada: e.estado === "aprobado", practica: r.titulo, feedback: e.feedback, ruta: `/aula/${r.modulos.curso_id}/${r.modulo_id}` });
}

/** Requisito "revisión docente": se cumple sin archivo, después de ver la práctica en clase o en vivo. */
export async function marcarRevision(fd: FormData) {
  const ruta = `/panel/entregas?academia=${String(fd.get("academia_id") ?? "")}`;
  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("marcar_revision_docente", { p_requisito: String(fd.get("requisito_id") ?? ""), p_alumno: String(fd.get("alumno_id") ?? "") });
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath("/panel/entregas");
  redirect(`${ruta}&ok=${encodeURIComponent("Requisito cumplido")}`);
}

// ---------------------------------------------------------------------------
// Vivos
// ---------------------------------------------------------------------------
const esquemaVivo = z.object({
  academia_id: z.string().uuid(),
  curso_id: z.string().uuid("Elegí un curso"),
  modulo_id: z.string().optional().transform((v) => (v ? v : null)),
  titulo: texto(120).min(3, "Poné un título a la sesión"),
  inicia_en: z.string().min(1, "Elegí fecha y hora"),
  zona: z.string().optional(),
  duracion_min: z.coerce.number().int().min(5).max(480),
  capacidad: z.coerce.number().int().min(1),
  grabar: z.string().optional().transform((v) => v === "on"),
});

export async function programarVivo(fd: FormData) {
  const academiaId = String(fd.get("academia_id") ?? "");
  const ruta = `/panel/vivos?academia=${academiaId}`;
  const d = validar(esquemaVivo, fd, ruta);
  const { supabase, usuario, academia } = await contextoConAcademia(academiaId);
  if (academia.plan.max_participantes_vivo <= 0) fallar(ruta, "Tu plan no incluye vivos");

  // datetime-local no trae zona: el navegador manda su desfase en minutos (getTimezoneOffset).
  const desfase = Number(d.zona ?? "0");
  const inicio = new Date(`${d.inicia_en}:00Z`);
  if (Number.isNaN(inicio.getTime())) fallar(ruta, "Fecha inválida");
  inicio.setMinutes(inicio.getMinutes() + (Number.isFinite(desfase) ? desfase : 0));

  const capacidad = hayProveedorVivo ? capacidadSala(academia.plan, d.capacidad) : capacidadVivo(academia.plan, hayReparto);
  const grabar = d.grabar && academia.plan.grabacion_vivos;

  const { data: sesion, error } = await supabase
    .from("sesiones_vivo")
    .insert({
      academia_id: academia.id,
      curso_id: d.curso_id,
      modulo_id: d.modulo_id,
      anfitrion_id: usuario.id,
      titulo: d.titulo,
      inicia_en: inicio.toISOString(),
      duracion_min: hayProveedorVivo ? d.duracion_min : 60,
      capacidad,
      grabar,
      proveedor: hayProveedorVivo ? "daily" : "directo",
    })
    .select("id")
    .single();
  if (error || !sesion) fallar(ruta, traducirError(error?.message ?? "No se pudo programar la sesión"));

  if (hayProveedorVivo) try {
    const vivo = adaptadorVivo();
    const expiraEn = new Date(inicio.getTime() + (d.duracion_min + 60) * 60_000);
    const sala = await vivo.crearSala({ sesionId: sesion.id, capacidad, grabar, expiraEn });
    await supabase.from("sesiones_vivo").update({ sala_id_externo: sala.idExterno }).eq("id", sesion.id);
  } catch (e) {
    fallar(ruta, `La sesión se guardó pero no se pudo crear la sala: ${(e as Error).message}`);
  }
  revalidatePath("/panel/vivos");
  redirect(`${ruta}&ok=${encodeURIComponent("Sesión programada")}`);
}

/** Cierra una clase programada: los alumnos pasan a la pantalla de vivo terminado. */
export async function finalizarVivo(fd: FormData) {
  const academiaId = String(fd.get("academia_id") ?? "");
  const ruta = `/panel/vivos?academia=${academiaId}`;
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("sesiones_vivo").update({ estado: "finalizada" }).eq("id", String(fd.get("sesion_id") ?? "")).in("estado", ["programada", "en_curso"]);
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath("/panel/vivos");
  redirect(`${ruta}&ok=${encodeURIComponent("Clase finalizada")}`);
}

export async function cancelarVivo(fd: FormData) {
  const academiaId = String(fd.get("academia_id") ?? "");
  const ruta = `/panel/vivos?academia=${academiaId}`;
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("sesiones_vivo").update({ estado: "cancelada" }).eq("id", String(fd.get("sesion_id") ?? ""));
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath("/panel/vivos");
  redirect(ruta);
}

// ---------------------------------------------------------------------------
// Billetera: cuentas de cobro y retiros. La base valida saldo, mínimo, frecuencia y cuenta.
// ---------------------------------------------------------------------------
const rutaBilletera = (academiaId: string) => `/panel/ingresos?academia=${encodeURIComponent(academiaId)}`;

const esquemaCuenta = z.object({
  academia_id: z.string().uuid(),
  titular: texto(120).min(2, "Indicá el titular de la cuenta"),
  documento_fiscal: texto(40).min(5, "Indicá el RUT, CUIT, CPF o documento del titular"),
  banco: texto(80).min(2, "Indicá el banco o la billetera"),
  tipo_cuenta: z.enum(TIPOS_CUENTA, "Elegí el tipo de cuenta"),
  numero_o_alias: texto(80).min(3, "Indicá el número de cuenta o alias"),
  moneda: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Elegí la moneda"),
});

export async function agregarCuentaCobro(fd: FormData) {
  const ruta = rutaBilletera(String(fd.get("academia_id") ?? ""));
  const d = validar(esquemaCuenta, fd, ruta);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("cuentas_cobro").insert(d);
  if (error) fallar(ruta, error.message.includes("cuentas_cobro_sin_repetir") ? "Esa cuenta ya está cargada" : traducirError(error.message));
  revalidatePath("/panel/ingresos");
  redirect(`${ruta}&ok=${encodeURIComponent("Cuenta enviada a verificación")}`);
}

export async function quitarCuentaCobro(fd: FormData) {
  const ruta = rutaBilletera(String(fd.get("academia_id") ?? ""));
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("cuentas_cobro").update({ activa: false }).eq("id", String(fd.get("cuenta_id") ?? ""));
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath("/panel/ingresos");
  redirect(`${ruta}&ok=${encodeURIComponent("Cuenta quitada")}`);
}

const esquemaRetiro = z.object({
  academia_id: z.string().uuid(),
  cuenta_cobro_id: z.string().uuid("Elegí una cuenta verificada"),
  moneda: z.string().regex(/^[A-Z]{3}$/),
  monto: z.coerce.number().positive("El monto debe ser mayor a 0"),
});

export async function solicitarRetiro(fd: FormData) {
  const ruta = rutaBilletera(String(fd.get("academia_id") ?? ""));
  const { monto, ...d } = validar(esquemaRetiro, fd, ruta);
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("liquidaciones").insert({ ...d, monto_centavos: Math.round(monto * 100) });
  if (error) fallar(ruta, traducirError(error.message));
  revalidatePath("/panel/ingresos");
  redirect(`${ruta}&ok=${encodeURIComponent("Retiro solicitado. Te avisamos acá cuando esté pagado.")}`);
}

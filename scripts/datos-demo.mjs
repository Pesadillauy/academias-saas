// Carga datos de ejemplo (academias, cursos, módulos, quiz, vivos y usuarios de prueba).
// Uso: node --env-file=.env.local scripts/datos-demo.mjs
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
// Sin DEMO_CLAVE, cada cuenta nueva nace con una clave al azar que nadie conoce.
const CLAVE = process.env.DEMO_CLAVE;
const VIDEOS = ["https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4", "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4"];
const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };

async function usuario(email, nombre) {
  const { data } = await admin.auth.admin.listUsers();
  const existe = data?.users.find((u) => u.email === email);
  if (existe) {
    if (CLAVE) ok(await admin.auth.admin.updateUserById(existe.id, { password: CLAVE }));
    return existe.id;
  }
  return ok(await admin.auth.admin.createUser({ email, password: CLAVE || crypto.randomUUID(), email_confirm: true, user_metadata: { nombre } })).user.id;
}
const rubro = async (slug) => ok(await admin.from("rubros").select("id").eq("slug", slug).single()).id;
const plan = async (slug) => ok(await admin.from("planes").select("id").eq("slug", slug).single()).id;

const docente = await usuario("docente@demo.com", "Martín Ferreira");
const docente2 = await usuario("unas@demo.com", "Lucía Pereyra");
const alumna = await usuario("alumna@demo.com", "Sofía Rodríguez");

async function academia(datos, rubros) {
  const previa = (await admin.from("academias").select("id").eq("slug", datos.slug).maybeSingle()).data;
  if (previa) return previa.id;
  const a = ok(await admin.from("academias").insert({ ...datos, ejemplo: true }).select("id").single());
  for (const r of rubros) ok(await admin.from("academias_rubros").insert({ academia_id: a.id, rubro_id: await rubro(r) }));
  return a.id;
}
const fadeLab = await academia({ slug: "fade-lab", nombre: "Fade Lab", tipo: "estudio", propietario_id: docente, plan_id: await plan("academia-estudio"), verificada: true,
  descripcion: "Barbería moderna: degradados, perfilado y barba. 12 años formando barberos en Montevideo.", portada_url: "/demo/fadelab.jpg",
  tema: { primario: "#111827", secundario: "#d97706", acento: "#059669" } }, ["barberia"]);
const nail = await academia({ slug: "nail-studio-lu", nombre: "Nail Studio Lu", tipo: "personal", propietario_id: docente2, plan_id: await plan("creador-pro"), verificada: true,
  descripcion: "Uñas esculpidas, kapping y nail art con técnica prolija.", portada_url: "/demo/nailstudio.jpg",
  tema: { primario: "#831843", secundario: "#db2777", acento: "#be185d" } }, ["unas"]);

async function curso(c, modulos) {
  const previa = (await admin.from("cursos").select("id").eq("academia_id", c.academia_id).eq("slug", c.slug).maybeSingle()).data;
  if (previa) return previa.id;
  const nuevo = ok(await admin.from("cursos").insert({ ...c, estado: "borrador" }).select("id").single());
  for (const [i, m] of modulos.entries()) {
    const video = ok(await admin.from("video_assets").insert({ academia_id: c.academia_id, proveedor: "demo", estado: "listo", playback_id: VIDEOS[i % VIDEOS.length] }).select("id").single());
    const mod = ok(await admin.from("modulos").insert({ curso_id: nuevo.id, orden: i + 1, titulo: m.titulo, descripcion: m.desc, contenido_md: m.md ?? null, es_vista_previa: i === 0, video_asset_id: video.id }).select("id").single());
    for (const r of m.req ?? []) {
      const req = ok(await admin.from("requisitos_modulo").insert({ modulo_id: mod.id, tipo: r.tipo, titulo: r.titulo, puntos: r.puntos ?? 10, config: r.config ?? {} }).select("id").single());
      for (const q of r.preguntas ?? []) {
        const p = ok(await admin.from("quiz_preguntas").insert({ requisito_id: req.id, enunciado: q.e, opciones: q.o.map((t, j) => ({ id: "abcd"[j], texto: t })) }).select("id").single());
        ok(await admin.from("quiz_claves").insert({ pregunta_id: p.id, correctas: q.c }));
      }
    }
  }
  ok(await admin.from("cursos").update({ estado: "publicado" }).eq("id", nuevo.id));
  return nuevo.id;
}

const fade = await curso({ academia_id: fadeLab, rubro_id: await rubro("barberia"), instructor_id: docente, slug: "fade-desde-cero", titulo: "Fade desde cero",
  subtitulo: "Dominá el degradado con máquina y tijera, paso a paso y con revisión de tu trabajo.", portada_url: "/demo/fade.jpg", nivel: "inicial",
  modelo_acceso: "gratis", destacado: true, descripcion: "Aprendé el degradado clásico y el skin fade.\n\nCada módulo se desbloquea cuando aprobás el quiz o tu docente aprueba tu práctica." }, [
  { titulo: "Herramientas y peines", desc: "Máquinas, cuchillas y cómo elegir el peine.", md: "• Máquina con cuchilla ajustable\n• Peines del 0,5 al 4\n• Navaja y shaver para el acabado",
    req: [{ tipo: "quiz", titulo: "Quiz: herramientas", config: { puntaje_minimo: 70, intentos_max: 3 }, preguntas: [
      { e: "¿Qué peine usás para la zona más baja de un fade medio?", o: ["El 0,5 o sin peine", "El 4", "El 8"], c: ["a"] },
      { e: "¿Para qué sirve el shaver?", o: ["Marcar la línea", "Dejar la piel al ras en el skin fade", "Peinar"], c: ["b"] }] }] },
  { titulo: "Tu primer degradado", desc: "Subí la foto de tu primer fade para que te revisen.", req: [{ tipo: "entrega_multimedia", titulo: "Foto de tu fade (frente, perfil y nuca)", puntos: 30,
      config: { instrucciones: "Sacá 3 fotos con buena luz: frente, perfil y nuca. Se tiene que ver la transición sin líneas marcadas.", tipos: ["image", "video"], max_archivos: 5 } }] },
  { titulo: "Skin fade en vivo", desc: "Clase en vivo con correcciones en tiempo real.", req: [{ tipo: "asistencia_vivo", titulo: "Asistí a la clase en vivo", puntos: 20, config: { minutos_minimos: 30 } }] },
  { titulo: "Perfilado final", desc: "Navaja, contornos y acabado.", req: [{ tipo: "revision_docente", titulo: "Revisión presencial del docente", puntos: 40 }] },
]);
await curso({ academia_id: fadeLab, rubro_id: await rubro("barberia"), instructor_id: docente, slug: "barba-perfecta", titulo: "Barba perfecta", subtitulo: "Perfilado, toalla caliente y navaja.",
  portada_url: "/demo/barba.jpg", nivel: "intermedio", modelo_acceso: "pago_unico", precio_centavos: 200000, moneda: "UYU" }, [
  { titulo: "Diagnóstico de barba", desc: "Tipos de vello y formas de rostro." }, { titulo: "Perfilado con navaja", desc: "Seguridad y técnica." }]);
await curso({ academia_id: nail, rubro_id: await rubro("unas"), instructor_id: docente2, slug: "unas-esculpidas", titulo: "Uñas esculpidas en acrílico", subtitulo: "Estructura, ápice y limado profesional.",
  portada_url: "/demo/unas.jpg", nivel: "inicial", modelo_acceso: "pago_unico_o_suscripcion", precio_centavos: 129000, moneda: "UYU", destacado: true }, [
  { titulo: "Preparación de la uña", desc: "Higiene y preparación." }, { titulo: "Molde y estructura", desc: "Colocación del molde." }]);
await curso({ academia_id: nail, rubro_id: await rubro("unas"), instructor_id: docente2, slug: "kapping-gel", titulo: "Kapping en gel", subtitulo: "Refuerzo natural que dura.",
  portada_url: "/demo/kapping.jpg", nivel: "inicial", modelo_acceso: "suscripcion" }, [{ titulo: "Qué es el kapping", desc: "Diferencias con esculpidas." }]);

// Vivo del módulo 3
const m3 = ok(await admin.from("modulos").select("id").eq("curso_id", fade).eq("orden", 3).single());
const abiertas = ok(await admin.from("sesiones_vivo").select("id, inicia_en").eq("curso_id", fade).eq("modulo_id", m3.id).eq("anfitrion_id", docente).eq("estado", "programada").order("inicia_en", { ascending: false }));
// Queda una sola: antes cada publicación sumaba otra igual.
const vigente = abiertas.find((s) => Date.parse(s.inicia_en) > Date.now());
const sobran = abiertas.filter((s) => s !== vigente).map((s) => s.id);
if (sobran.length) ok(await admin.from("sesiones_vivo").update({ estado: "cancelada" }).in("id", sobran));
if (!vigente) {
  const inicio = new Date(Date.now() + 2 * 86400000);
  ok(await admin.from("sesiones_vivo").insert({ academia_id: fadeLab, curso_id: fade, modulo_id: m3.id, anfitrion_id: docente, titulo: "Skin fade en vivo con Martín", inicia_en: inicio.toISOString(), duracion_min: 60, capacidad: 5, proveedor: "directo" }));
}
console.log("Datos de ejemplo listos. Usuarios (clave en DEMO_CLAVE): docente@demo.com, unas@demo.com, alumna@demo.com");

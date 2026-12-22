"use server";
import sharp from "sharp";
import { revalidatePath } from "next/cache";
import { leerPermiso } from "@/dominio/cuidado";
import { leerReceta } from "@/dominio/receta";
import { estaSuspendida, SUSPENDIDA } from "@/lib/cuidado";
import { rutasFotos } from "@/lib/trabajos";
import { buscarPista } from "@/lib/pistas";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { despacharAvisos } from "@/servicios/avisos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Devuelve el error en lugar de redirigir: quien publica no pierde el texto ni la foto. */
export type Resultado = { ok: string; error?: undefined } | { ok?: undefined; error: string };

const SIN_SESION = () => "Tu sesión venció. Ingresá de nuevo en otra pestaña y volvé a intentar.";
const FOTO_MALA = () => "No pudimos leer esa foto. Probá con otra JPG, PNG o WebP.";
const REINTENTAR = () => "No pudimos publicar. Revisá tu conexión y probá de nuevo.";
const POR_DIA = 10;
const UN_DIA = 86400000;

async function sesion() {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  return { db, uid: user?.id };
}

async function aWebp(archivo: FormDataEntryValue | null, ancho: number, alto: number) {
  if (!(archivo instanceof File) || !archivo.size || archivo.size > 5242880) return null;
  return sharp(Buffer.from(await archivo.arrayBuffer()), { limitInputPixels: 40000000 })
    .rotate().resize(ancho, alto, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer().catch(() => null);
}

const campo = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Fotos 2 a 10 de un trabajo que todavía no se publicó. */
export async function subirFotoExtra(f: FormData): Promise<Resultado> {
  const { db, uid } = await sesion();
  if (!uid) return { error: SIN_SESION() };
  const id = campo(f, "id", 36), numero = Number(f.get("numero"));
  if (!UUID.test(id) || !Number.isInteger(numero) || numero < 2 || numero > 10) return { error: REINTENTAR() };
  const foto = await aWebp(f.get("archivo"), 1440, 1800);
  if (!foto) return { error: FOTO_MALA() };
  const { error } = await db.storage.from("trabajos").upload(`${uid}/${id}-${numero}.webp`, foto, { contentType: "image/webp" });
  return error ? { error: REINTENTAR() } : { ok: "" };
}

/** Borra las fotos extra de una publicación que no llegó a hacerse. */
export async function descartarFotos(id: string, hasta: number): Promise<void> {
  const { db, uid } = await sesion();
  if (!uid || !UUID.test(id) || !(hasta >= 2 && hasta <= 10)) return;
  if ((await db.from("trabajos").select("id").eq("id", id).maybeSingle()).data) return;
  await db.storage.from("trabajos").remove(rutasFotos(uid, id, hasta));
}

export async function publicarTrabajo(f: FormData): Promise<Resultado> {
  const { db, uid } = await sesion();
  if (!uid) return { error: SIN_SESION() };
  const texto = campo(f, "texto", 800);
  if (!texto) return { error: "Contá qué técnica usaste." };
  const permiso = leerPermiso(f.get("personas"), !!f.get("permiso"));
  if (permiso.error !== undefined) return { error: permiso.error };
  if (await estaSuspendida(db)) return { error: SUSPENDIDA() };
  const foto = await aWebp(f.get("archivo"), 1440, 1800);
  if (!foto) return { error: FOTO_MALA() };

  const propuesto = campo(f, "id", 36), cantidad = Number(f.get("fotos") ?? 1);
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 10) return { error: REINTENTAR() };
  const id = UUID.test(propuesto) ? propuesto : crypto.randomUUID();
  const ruta = `${uid}/${id}.webp`;
  const fotos = db.storage.from("trabajos");
  if ((await fotos.upload(ruta, foto, { contentType: "image/webp" })).error) return { error: REINTENTAR() };

  const slug = campo(f, "rubro", 80);
  const rubro = slug ? (await db.from("rubros").select("id").eq("slug", slug).maybeSingle()).data : null;
  const musica = buscarPista(f.get("musica"))?.archivo;
  const lugar = campo(f, "lugar", 100);
  const receta = leerReceta(f.get("receta"));
  const base = campo(f, "basado_en", 36);
  // Las columnas opcionales solo viajan con valor: así funciona aunque falte una migración.
  const { error } = await db.from("trabajos").insert({
    id, autor: uid, texto, fotos: cantidad, permiso_imagen: permiso.valor,
    ...(rubro && { rubro_id: rubro.id }), ...(musica && { musica }), ...(lugar && { lugar }),
    ...(receta && { receta }), ...(UUID.test(base) && { basado_en: base }),
  });
  if (error) {
    await fotos.remove([ruta]);
    return { error: REINTENTAR() };
  }
  const desafio = campo(f, "desafio", 36);
  const participa = UUID.test(desafio) ? await db.rpc("desafio_participar", { p_desafio: desafio, p_trabajo: id }) : null;
  despacharAvisos();
  revalidatePath("/", "layout");
  if (participa?.error) return { ok: `Recibimos tu trabajo, pero no entró al desafío. ${participa.error.code === "PL001" ? participa.error.message : "Probá presentarlo desde la página del desafío"}.` };
  if (permiso.valor === "menor") return { ok: "Recibimos tu trabajo. Como aparece un menor, lo revisamos antes de mostrarlo." };
  return { ok: participa ? "Listo, tu trabajo ya está participando." : "Listo, tu trabajo ya está en la comunidad." };
}

/** Peso máximo de video que acepta hoy el bucket. */
export async function limiteVideo(): Promise<number> {
  const { data } = await crearClienteAdmin().storage.getBucket("red-medios");
  return data?.file_size_limit ?? 5242880;
}

async function cupo(db: Awaited<ReturnType<typeof crearClienteServidor>>, uid: string): Promise<string | null> {
  const { count, error } = await db.from("red_medios").select("id", { count: "exact", head: true })
    .eq("autor", uid).gte("creado", new Date(Date.now() - UN_DIA).toISOString());
  if (error) return "Las historias no están disponibles en este momento. Probá más tarde.";
  return (count ?? 0) >= POR_DIA ? `Llegaste al límite de ${POR_DIA} historias y tomas por día.` : null;
}

/** El video sube directo del navegador al almacenamiento: no pasa por el límite de las Server Actions. */
export async function prepararVideo(tipo: string): Promise<{ url: string; ruta: string; error?: undefined } | { error: string }> {
  const { db, uid } = await sesion();
  if (!uid) return { error: SIN_SESION() };
  const lleno = await cupo(db, uid);
  if (lleno) return { error: lleno };
  const ruta = `${uid}/${crypto.randomUUID()}.${tipo === "video/webm" ? "webm" : "mp4"}`;
  const { data, error } = await crearClienteAdmin().storage.from("red-medios").createSignedUploadUrl(ruta);
  return error ? { error: REINTENTAR() } : { url: data.signedUrl, ruta };
}

async function esVideo(url: string | undefined) {
  if (!url) return false;
  const r = await fetch(url, { headers: { Range: "bytes=0-15" }, cache: "no-store", signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!r?.ok) return false;
  const inicio = Buffer.from(await r.arrayBuffer());
  return inicio.toString("ascii", 4, 8) === "ftyp" || inicio.subarray(0, 4).toString("hex") === "1a45dfa3";
}

export async function publicarMedio(f: FormData): Promise<Resultado> {
  const { db, uid } = await sesion();
  if (!uid) return { error: SIN_SESION() };
  const bucket = crearClienteAdmin().storage.from("red-medios");
  const subido = campo(f, "ruta", 120);
  const video = new RegExp(`^${uid}/[0-9a-f-]{36}\\.(mp4|webm)$`).test(subido);
  if (video) {
    // Una ruta que ya está publicada no se vuelve a usar ni se borra.
    const { data } = await db.from("red_medios").select("id").eq("archivo", subido).maybeSingle();
    if (data) return { error: REINTENTAR() };
  }
  const descartar = async (error: string): Promise<Resultado> => {
    if (video) await bucket.remove([subido]);
    return { error };
  };

  const tipo = f.get("tipo") === "toma" ? "toma" : "historia";
  const titulo = campo(f, "texto", 140);
  const enlace = campo(f, "enlace", 500);
  if (!titulo) return descartar("Contá qué técnica estás mostrando.");
  const permiso = leerPermiso(f.get("personas"), !!f.get("permiso"));
  if (permiso.error !== undefined) return descartar(permiso.error);
  if (await estaSuspendida(db)) return descartar(SUSPENDIDA());
  if (tipo === "toma" && !video) return { error: "Las tomas son videos. Elegí uno o publicá la foto como historia." };
  if (enlace && (!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/?#][^\s\\]*)?$/i.test(enlace) || !URL.canParse(enlace)))
    return descartar("Revisá el enlace: tiene que empezar con https://");
  const lleno = await cupo(db, uid);
  if (lleno) return descartar(lleno);

  let archivo = subido;
  if (video) {
    const { data } = await bucket.createSignedUrl(subido, 60);
    if (!await esVideo(data?.signedUrl)) return descartar("No pudimos leer ese video. Probá con otro MP4, MOV o WebM.");
  } else {
    const foto = await aWebp(f.get("archivo"), 1080, 1920);
    if (!foto) return { error: FOTO_MALA() };
    archivo = `${uid}/${crypto.randomUUID()}.webp`;
    if ((await bucket.upload(archivo, foto, { contentType: "image/webp" })).error) return { error: REINTENTAR() };
  }

  // Quien administra ya es quien revisa: lo suyo se muestra directo.
  const directo = Boolean((await db.rpc("es_admin")).data);
  const { error } = await crearClienteAdmin().from("red_medios").insert({
    autor: uid, archivo, tipo, titulo, musica: buscarPista(f.get("musica"))?.archivo ?? null,
    permiso_imagen: permiso.valor, lugar: permiso.valor === "menor" ? "" : campo(f, "lugar", 100), enlace, etiqueta: campo(f, "etiqueta", 48), seguidores: f.get("publico") !== "comunidad",
    ...(directo && { estado: "visible", visible_desde: new Date().toISOString() }),
  });
  if (error) {
    await bucket.remove([archivo]);
    return { error: REINTENTAR() };
  }
  revalidatePath("/", "layout");
  const nombre = tipo === "toma" ? "toma" : "historia";
  return { ok: directo ? `Listo, tu ${nombre} ya se ve.` : `Recibimos tu ${nombre}. La revisamos y se publica sola.` };
}

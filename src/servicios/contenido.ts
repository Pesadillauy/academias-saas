import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { adaptadorRed } from "@/adaptadores/redes";
import { CANALES, CANALES_AUTOMATICOS, enlaceMedido, esCanal, franjaVigente, pendientes, textoPara, type Canal, type Pieza } from "@/dominio/contenido";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { crearClienteAdmin } from "@/lib/supabase/admin";

export interface ConfigContenido { activo: boolean; activado_en: string | null; canales: string[]; horas: number[]; autor: string | null }
type Db = ReturnType<typeof crearClienteAdmin>;

export function canalConectado(canal: Canal): boolean {
  const { red } = CANALES[canal];
  return red === "pulsolook" || (red !== null && adaptadorRed(red).conectada());
}

/**
 * La cuenta con la que PulsoLook publica dentro de PulsoLook. Se crea al prenderlo por primera vez y nadie entra con ella.
 * Usa la clave de servicio: quien llama ya tiene que haber comprobado que es admin.
 */
export async function prepararCuentaOficial(): Promise<void> {
  const db = crearClienteAdmin();
  const previa = await db.from("contenido_config").select("autor").maybeSingle();
  if (previa.error) throw new Error(previa.error.message);
  if (previa.data?.autor) return;
  const { data, error } = await db.auth.admin.createUser({ email: "oficial@pulsolook.noxpory.com", password: randomUUID() + randomUUID(), email_confirm: true, user_metadata: { nombre: "PulsoLook" } });
  if (error) throw new Error(`No se pudo crear la cuenta oficial: ${error.message}`);
  const id = data.user.id;
  await db.from("perfiles").update({ avatar_url: urlSitio("/app/icono-512.png", env.NEXT_PUBLIC_SITIO_URL) }).eq("id", id);
  await db.from("red_verificacion").upsert({ perfil: id, tipo: "Empresa", respaldo: "Cuenta oficial", estado: "aprobada" });
  const r = await db.from("contenido_config").update({ autor: id }).eq("id", true);
  if (r.error) throw new Error(r.error.message);
}

async function publicarEnPulsoLook(db: Db, canal: Canal, p: Pieza, autor: string | null): Promise<string> {
  if (!autor) throw new Error("Falta la cuenta oficial. Apagá y volvé a prender.");
  const origen = db.storage.from("contenido");
  const aWebp = async (ruta: string, ancho: number, alto: number) => {
    const { data, error } = await origen.download(ruta);
    if (error) throw new Error(`No se encontró ${ruta}`);
    return sharp(Buffer.from(await data.arrayBuffer())).resize(ancho, alto, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
  };
  const id = randomUUID();
  const subidos: string[] = [];
  const destino = db.storage.from(canal === "pulsolook_trabajo" ? "trabajos" : "red-medios");
  const subir = async (ruta: string, foto: Buffer) => {
    const { error } = await destino.upload(ruta, foto, { contentType: "image/webp" });
    if (error) throw new Error(error.message);
    subidos.push(ruta);
  };
  try {
    if (canal === "pulsolook_trabajo") {
      if (p.tipo === "video") throw new Error("El muro es solo para fotos");
      for (const [i, a] of p.archivos.entries()) await subir(`${autor}/${id}${i ? `-${i + 1}` : ""}.webp`, await aWebp(a.ruta, 1440, 1800));
      const rubro = p.rubro ? (await db.from("rubros").select("id").eq("slug", p.rubro).maybeSingle()).data : null;
      const { error } = await db.from("trabajos").insert({ id, autor, texto: textoPara(canal, p), fotos: p.archivos.length, ...(rubro && { rubro_id: rubro.id }) });
      if (error) throw new Error(error.message);
      return id;
    }
    if (canal === "pulsolook_toma" && p.tipo !== "video") throw new Error("Las tomas son solo videos");
    const archivo = `${autor}/${id}.${p.tipo === "video" ? "mp4" : "webp"}`;
    if (p.tipo === "video") {
      const { error } = await origen.copy(p.archivos[0].ruta, archivo, { destinationBucket: "red-medios" });
      if (error) throw new Error(error.message);
      subidos.push(archivo);
    } else await subir(archivo, await aWebp(p.archivos[0].ruta, 1080, 1920));
    const { error } = await db.from("red_medios").insert({
      id, autor, archivo, tipo: canal === "pulsolook_toma" ? "toma" : "historia", titulo: p.titulo, seguidores: false,
      enlace: urlSitio(p.enlace, env.NEXT_PUBLIC_SITIO_URL), etiqueta: "Ver más", estado: "visible", visible_desde: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return id;
  } catch (e) {
    if (subidos.length) await destino.remove(subidos);
    throw e;
  }
}

async function publicarEnRed(db: Db, canal: Canal, p: Pieza): Promise<string> {
  const red = CANALES[canal].red;
  if (red === null || red === "pulsolook") throw new Error("Este canal no se publica solo");
  const rutas = [...p.archivos.map((a) => a.ruta), ...(p.portada ? [p.portada] : [])];
  const { data, error } = await db.storage.from("contenido").createSignedUrls(rutas, 3600);
  const urls = (data ?? []).flatMap((d) => d.signedUrl ?? []);
  if (error || urls.length !== rutas.length) throw new Error("Falta un archivo de esta pieza");
  const enlace = enlaceMedido(urlSitio(p.enlace, env.NEXT_PUBLIC_SITIO_URL), red, p.id);
  const r = await adaptadorRed(red).publicar({
    canal, tipo: p.tipo, archivos: urls.slice(0, p.archivos.length), portada: p.portada ? urls[p.archivos.length] : null, texto: textoPara(canal, p, enlace), alt: p.alt,
  });
  return r.id;
}

/**
 * Publica lo que toca en este horario, como mucho una pieza por canal. Se puede llamar todas las veces que haga falta.
 * Un fallo no se reintenta solo: si la red publicó y se cortó la respuesta, saldría repetido. Se reintenta desde /admin/contenido.
 */
export async function publicarPendientes(ahora = Date.now()): Promise<{ publicadas: number; fallos: number }> {
  const db = crearClienteAdmin();
  const resultado = { publicadas: 0, fallos: 0 };
  const { data: config, error } = await db.from("contenido_config").select("activo, activado_en, canales, horas, autor").maybeSingle<ConfigContenido>();
  if (error) throw new Error(error.message);
  if (!config?.activo || !config.activado_en) return resultado;

  await db.from("contenido_envios").update({ estado: "fallo", error: "Se cortó a mitad de camino. Fijate si salió antes de reintentar." })
    .eq("estado", "publicando").lt("creado_en", new Date(ahora - 30 * 60000).toISOString());

  const franja = franjaVigente(config.horas, config.activado_en, ahora);
  const canales = config.canales.filter(esCanal).filter((c) => CANALES_AUTOMATICOS.includes(c) && canalConectado(c));
  if (franja === null || !canales.length) return resultado;

  const [{ data: piezas, error: e1 }, { data: envios, error: e2 }] = await Promise.all([
    db.from("contenido_piezas").select("*").eq("activa", true).returns<Pieza[]>(),
    db.from("contenido_envios").select("pieza, canal, franja").limit(10000).returns<{ pieza: string; canal: string; franja: string }[]>(),
  ]);
  // Sin la lista completa se podría repetir algo: mejor esperar a la próxima vuelta.
  if (e1 || e2) throw new Error((e1 ?? e2)!.message);

  for (const canal of canales) {
    const propios = (envios ?? []).filter((e) => e.canal === canal);
    if (propios.some((e) => Date.parse(e.franja) === franja)) continue;
    const pieza = pendientes(piezas ?? [], canal, new Set(propios.map((e) => e.pieza)))[0];
    if (!pieza) continue;
    const { data: envio } = await db.from("contenido_envios").insert({ pieza: pieza.id, canal, franja: new Date(franja).toISOString() }).select("id").maybeSingle();
    if (!envio) continue; // Lo tomó otro servidor.
    try {
      const id = CANALES[canal].red === "pulsolook" ? await publicarEnPulsoLook(db, canal, pieza, config.autor) : await publicarEnRed(db, canal, pieza);
      await db.from("contenido_envios").update({ estado: "publicado", id_externo: id, publicado_en: new Date().toISOString() }).eq("id", envio.id);
      resultado.publicadas++;
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : "Error";
      console.error(`[contenido] ${canal} ${pieza.id}: ${mensaje}`);
      await db.from("contenido_envios").update({ estado: "fallo", error: mensaje.slice(0, 300) }).eq("id", envio.id);
      resultado.fallos++;
    }
  }
  return resultado;
}

let corriendo = false;
/** Revisa cada 5 minutos si hay algo para publicar, sin depender de un reloj externo. */
export function iniciarReloj() {
  const vuelta = async () => {
    if (corriendo) return;
    corriendo = true;
    try {
      await publicarPendientes();
    } catch (e) {
      console.error("[contenido]", e instanceof Error ? e.message : e);
    } finally {
      corriendo = false;
    }
  };
  setInterval(vuelta, 5 * 60000).unref();
}

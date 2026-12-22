import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { esquemaCatalogo, esquemaRuta } from "@/dominio/contenido";
import { crearClienteAdmin } from "@/lib/supabase/admin";

/** Carga del material desde scripts/cargar-contenido.mjs. Sin CONTENIDO_CLAVE (32 o más caracteres) no existe. */
function autorizado(req: Request) {
  const clave = process.env.CONTENIDO_CLAVE ?? "";
  const h = (s: string) => createHash("sha256").update(s).digest();
  return clave.length >= 32 && timingSafeEqual(h(req.headers.get("authorization") ?? ""), h(`Bearer ${clave}`));
}
const TIPOS: Record<string, string> = { mp4: "video/mp4", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
const MAXIMO = 52428800;
const falla = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Un archivo: PUT ?ruta=videos/x.mp4 con el contenido en el cuerpo. */
export async function PUT(req: Request) {
  if (!autorizado(req)) return falla("No existe", 404);
  const ruta = esquemaRuta.safeParse(new URL(req.url).searchParams.get("ruta"));
  if (!ruta.success) return falla("Ruta inválida", 400);
  if (Number(req.headers.get("content-length") ?? 0) > MAXIMO) return falla("El archivo supera 50 MB", 413);
  const cuerpo = await req.arrayBuffer();
  if (!cuerpo.byteLength || cuerpo.byteLength > MAXIMO) return falla("El archivo está vacío o supera 50 MB", 413);
  const { error } = await crearClienteAdmin().storage.from("contenido").upload(ruta.data, cuerpo, { upsert: true, contentType: TIPOS[ruta.data.split(".").pop()!.toLowerCase()] });
  return error ? falla(error.message, 500) : NextResponse.json({ ruta: ruta.data, bytes: cuerpo.byteLength });
}

/** El catálogo completo: lo que ya no está queda fuera de la cola, sin borrar lo publicado. */
export async function POST(req: Request) {
  if (!autorizado(req)) return falla("No existe", 404);
  const r = esquemaCatalogo.safeParse(await req.json().catch(() => null));
  if (!r.success) return NextResponse.json({ error: "Catálogo inválido", detalle: r.error.issues.slice(0, 20).map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  const { piezas } = r.data;
  const db = crearClienteAdmin();
  const { error } = await db.from("contenido_piezas").upsert(piezas.map((p) => ({ ...p, activa: true })));
  if (error) return falla(error.message, 400);
  const { data: todas } = await db.from("contenido_piezas").select("id").eq("activa", true);
  const sobran = (todas ?? []).map((t) => t.id as string).filter((id) => !piezas.some((p) => p.id === id));
  if (sobran.length) await db.from("contenido_piezas").update({ activa: false }).in("id", sobran);
  return NextResponse.json({ piezas: piezas.length, retiradas: sobran.length });
}

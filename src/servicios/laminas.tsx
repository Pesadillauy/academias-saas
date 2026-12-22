import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import type { Lamina } from "@/dominio/armador";
import { normalizarEstilo, paletaDe, TEXTO_PERFIL, type Paleta } from "@/dominio/estilo";
import { env } from "@/lib/env";

const ANCHO = 1080, ALTO = 1350;
const letra = (peso: 500 | 800) => readFile(path.join(process.cwd(), `src/servicios/fuentes/plus-jakarta-sans-latin-${peso}-normal.woff`));
let letras: Promise<[Buffer, Buffer]> | undefined;

/**
 * Foto lista para dibujar, o null. Solo abre fotos subidas a nuestro bucket público o que vienen con la página:
 * una dirección escrita a mano no tiene que hacer que el servidor visite otros sitios.
 */
async function foto(url: string | null | undefined, ancho: number, alto: number): Promise<string | null> {
  if (!url || url.includes("..")) return null;
  try {
    let datos: Buffer;
    if (/^\/[\w/-]+\.(jpg|png|webp)$/.test(url)) datos = await readFile(path.join(process.cwd(), "public", url));
    else if (url.startsWith(`${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/publico/`)) {
      const r = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: "error" });
      if (!r.ok) return null;
      datos = Buffer.from(await r.arrayBuffer());
    } else return null;
    return `data:image/jpeg;base64,${(await sharp(datos, { limitInputPixels: 35_000_000 }).resize(ancho, alto).jpeg({ quality: 88 }).toBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

async function dibujar(contenido: React.ReactElement): Promise<Buffer> {
  letras ??= Promise.all([letra(500), letra(800)]);
  const [normal, fuerte] = await letras;
  const r = new ImageResponse(contenido, { width: ANCHO, height: ALTO, fonts: [{ name: "Jakarta", data: normal, weight: 500 }, { name: "Jakarta", data: fuerte, weight: 800 }] });
  return Buffer.from(await r.arrayBuffer());
}

export interface MarcaLamina { academia: string; curso: string; tema: unknown }
const paleta = (tema: unknown): Paleta => paletaDe(normalizarEstilo(tema)) ?? paletaDe({ primario: "#d4af37" })!;

const Pie = ({ academia, p }: { academia: string; p: Paleta }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 30, fontSize: 28, color: p.suave }}>
    <div style={{ display: "flex", color: TEXTO_PERFIL, fontWeight: 800, maxWidth: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{academia}</div>
    <div style={{ display: "flex" }}>PulsoLook</div>
  </div>
);

export async function dibujarLamina(l: Lamina, clase: { numero: number; titulo: string }, m: MarcaLamina): Promise<Buffer> {
  const p = paleta(m.tema), color = l.tipo === "errores" ? "#ff9d8a" : p.detalle;
  const fotos = await Promise.all(l.items.map((i) => foto(i.foto, 400, 400))), hay = fotos.some(Boolean);
  // Con pocos pasos todo crece para llenar la lámina; con muchos o muy largos se achica para que entre.
  const n = l.items.length, largo = l.items.reduce((t, i) => t + i.texto.length, 0) * (hay ? 1.25 : 1);
  const cuerpo = n < 3 && largo < 200 ? 60 : n < 4 && largo < 260 ? 52 : largo < 260 ? 46 : largo < 420 ? 40 : largo < 560 ? 36 : largo < 800 ? 31 : 27;
  const lado = [0, 460, 380, 290, 215, 164][n];
  return dibujar(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: "70px 72px 56px", background: p.fondo, color: TEXTO_PERFIL, fontFamily: "Jakarta", fontWeight: 500 }}>
      <div style={{ display: "flex", fontSize: 28, color: p.suave }}>{`${m.curso.slice(0, 60)} · Clase ${clase.numero}`}</div>
      <div style={{ display: "flex", marginTop: 16, fontSize: clase.titulo.length > 45 ? 50 : 64, lineHeight: 1.1, fontWeight: 800, letterSpacing: "-0.03em" }}>{clase.titulo}</div>
      <div style={{ display: "flex", marginTop: 20, fontSize: 34, fontWeight: 800, color }}>{l.titulo}</div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", gap: n < 4 ? 48 : hay ? 22 : 34, paddingTop: 24 }}>
        {l.items.map((item, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 30 }}>
            {fotos[i] ? (
              <div style={{ display: "flex", position: "relative", width: lado, height: lado }}>
                {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
                <img src={fotos[i]!} width={lado} height={lado} style={{ borderRadius: 22 }} />
                <div style={{ position: "absolute", left: -12, top: -12, width: 56, height: 56, borderRadius: 28, display: "flex", alignItems: "center", justifyContent: "center", background: p.boton, color: p.sobreBoton, fontSize: 30, fontWeight: 800 }}>{l.desde + i}</div>
              </div>
            ) : l.tipo === "errores" ? (
              <svg width="48" height="48" viewBox="0 0 24 24" style={{ flexShrink: 0 }}><path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth="3" strokeLinecap="round" /></svg>
            ) : (
              <div style={{ display: "flex", flexShrink: 0, justifyContent: "center", width: hay ? lado : n < 4 ? 100 : 76, fontSize: n < 4 ? 96 : 68, lineHeight: 1, fontWeight: 800, color }}>{l.desde + i}</div>
            )}
            <div style={{ display: "flex", flex: 1, fontSize: cuerpo, lineHeight: 1.35 }}>{item.texto}</div>
          </div>
        ))}
      </div>
      <Pie academia={m.academia} p={p} />
    </div>,
  );
}

/** Placa para contar en redes que el curso existe. */
export async function dibujarPlaca(c: { subtitulo: string | null; logros: string[]; portada: string | null; respaldo: string | null }, m: MarcaLamina): Promise<Buffer> {
  const p = paleta(m.tema), imagen = (await foto(c.portada, ANCHO, 620)) ?? (await foto(c.respaldo, ANCHO, 620));
  return dibujar(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: p.fondo, color: TEXTO_PERFIL, fontFamily: "Jakarta", fontWeight: 500 }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      {imagen ? <img src={imagen} width={ANCHO} height={620} /> : <div style={{ display: "flex", height: 200, background: p.banda }} />}
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "48px 72px 56px" }}>
        <div style={{ display: "flex", fontSize: m.curso.length > 50 ? 52 : 70, lineHeight: 1.08, fontWeight: 800, letterSpacing: "-0.03em" }}>{m.curso}</div>
        {c.subtitulo && <div style={{ display: "flex", marginTop: 18, fontSize: 32, lineHeight: 1.35, color: p.suave }}>{c.subtitulo.slice(0, 120)}</div>}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", gap: 14 }}>
          {c.logros.slice(0, 3).map((t, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 32, lineHeight: 1.3 }}>
              <svg width="34" height="34" viewBox="0 0 24 24" style={{ flexShrink: 0 }}><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={p.detalle} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
              <div style={{ display: "flex", flex: 1 }}>{t.length > 90 ? `${t.slice(0, 88)}…` : t}</div>
            </div>
          ))}
        </div>
        <Pie academia={m.academia} p={p} />
      </div>
    </div>,
  );
}

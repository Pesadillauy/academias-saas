import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: { META_PAGINA_TOKEN: "clave", META_PAGINA_ID: "10", INSTAGRAM_ID: "20" } }));
const { crearInstagram, facebook } = await import("./meta");
const instagram = crearInstagram(0);

type Pedido = { ruta: string; datos: Record<string, unknown> | null };
function simular(estados: string[] = []) {
  const pedidos: Pedido[] = [];
  let n = 0;
  vi.stubGlobal("fetch", async (url: string, o: RequestInit) => {
    expect((o.headers as Record<string, string>).Authorization).toBe("Bearer clave");
    expect(url).not.toContain("clave");
    pedidos.push({ ruta: url.split("/v27.0/")[1], datos: o.body ? JSON.parse(String(o.body)) : null });
    return Response.json(url.includes("status_code") ? { status_code: estados.shift() ?? "FINISHED" } : { id: `id${++n}` });
  });
  return pedidos;
}
afterEach(() => vi.unstubAllGlobals());
const base = { archivos: ["https://x/1.jpg"], portada: null, texto: "Hola", alt: "Una foto" };

describe("Instagram", () => {
  it("espera a que el reel esté procesado antes de publicarlo", async () => {
    const pedidos = simular(["IN_PROGRESS", "FINISHED"]);
    const r = await instagram.publicar({ ...base, canal: "instagram_reel", tipo: "video", archivos: ["https://x/1.mp4"], portada: "https://x/p.jpg" });
    expect(pedidos.map((p) => p.ruta)).toEqual(["20/media", "id1?fields=status_code", "id1?fields=status_code", "20/media_publish"]);
    expect(pedidos[0].datos).toMatchObject({ media_type: "REELS", video_url: "https://x/1.mp4", caption: "Hola", cover_url: "https://x/p.jpg" });
    expect(r.id).toBe("id2");
  });
  it("las historias van sin texto", async () => {
    const pedidos = simular();
    await instagram.publicar({ ...base, canal: "instagram_historia", tipo: "imagen" });
    expect(pedidos[0].datos).toEqual({ media_type: "STORIES", image_url: "https://x/1.jpg" });
  });
  it("arma el carrusel con todas las fotos en orden", async () => {
    const pedidos = simular();
    await instagram.publicar({ ...base, canal: "instagram_feed", tipo: "carrusel", archivos: ["https://x/1.jpg", "https://x/2.jpg"] });
    expect(pedidos.find((p) => p.datos?.media_type === "CAROUSEL")?.datos).toMatchObject({ children: "id1,id2", caption: "Hola" });
  });
  it("si falla el proceso, no publica", async () => {
    const pedidos = simular(["ERROR"]);
    await expect(instagram.publicar({ ...base, canal: "instagram_feed", tipo: "imagen" })).rejects.toThrow("no pudo procesar");
    expect(pedidos.some((p) => p.ruta.endsWith("media_publish"))).toBe(false);
  });
});

it("Facebook junta varias fotos en una sola publicación", async () => {
  const pedidos = simular();
  await facebook.publicar({ ...base, canal: "facebook", tipo: "carrusel", archivos: ["https://x/1.jpg", "https://x/2.jpg"] });
  expect(pedidos.map((p) => p.ruta)).toEqual(["10/photos", "10/photos", "10/feed"]);
  expect(pedidos[2].datos).toEqual({ message: "Hola", attached_media: [{ media_fbid: "id1" }, { media_fbid: "id2" }] });
});

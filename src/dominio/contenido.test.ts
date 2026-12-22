import { describe, expect, it } from "vitest";
import { enlaceMedido, esquemaCatalogo, franjaVigente, pendientes, proximasFranjas, textoPara } from "./contenido";

const uy = (s: string) => Date.parse(`${s}-03:00`);
const pieza = { id: "fade-uno", tipo: "video", rubro: "barberia", publico: "todos", archivos: [{ ruta: "videos/fade.mp4", ancho: 1080, alto: 1920, duracion: 12 }], canales: ["instagram_reel"], titulo: "Fade", texto: "Hola", hashtags: ["barberia", "#fade"], alt: "", enlace: "/rubros/barberia", orden: 1 };
const catalogo = (...piezas: object[]) => esquemaCatalogo.safeParse({ version: 1, piezas });

describe("catálogo", () => {
  it("acepta una pieza completa y ordena los hashtags", () => {
    const r = catalogo(pieza);
    expect(r.success && r.data.piezas[0].hashtags).toEqual(["#barberia", "#fade"]);
    expect(r.success && r.data.piezas[0].portada).toBeNull();
  });
  it("rechaza lo que rompería al publicar", () => {
    expect(catalogo(pieza, pieza).success).toBe(false);
    expect(catalogo({ ...pieza, archivos: [{ ruta: "../x.mp4", ancho: 1, alto: 1 }] }).success).toBe(false);
    expect(catalogo({ ...pieza, tipo: "imagen" }).success).toBe(false);
    expect(catalogo({ ...pieza, canales: ["myspace"] }).success).toBe(false);
    expect(catalogo({ ...pieza, enlace: "//otro.com" }).success).toBe(false);
  });
});

describe("horarios", () => {
  const antes = "2026-12-01T00:00:00Z";
  it("publica desde la hora elegida, en hora de Uruguay, y hasta dos horas después", () => {
    expect(franjaVigente([19], antes, uy("2026-12-22T18:59:00"))).toBeNull();
    expect(franjaVigente([19], antes, uy("2026-12-22T19:04:00"))).toBe(uy("2026-12-22T19:00:00"));
    expect(franjaVigente([19], antes, uy("2026-12-22T21:00:00"))).toBeNull();
  });
  it("cruza la medianoche", () => {
    expect(franjaVigente([23], antes, uy("2026-12-23T00:30:00"))).toBe(uy("2026-12-22T23:00:00"));
  });
  it("al prenderlo no sale lo de un horario que ya pasó", () => {
    expect(franjaVigente([19], "2026-12-22T22:10:00Z", uy("2026-12-22T19:15:00"))).toBeNull();
  });
  it("calcula los próximos horarios en orden", () => {
    expect(proximasFranjas([19, 12], uy("2026-12-22T13:00:00"), 3)).toEqual([uy("2026-12-22T19:00:00"), uy("2026-12-23T12:00:00"), uy("2026-12-23T19:00:00")]);
  });
});

it("la cola respeta el orden y saltea lo ya enviado", () => {
  const p = (id: string, orden: number, canales = ["facebook" as const]) => ({ id, orden, canales });
  expect(pendientes([p("c", 3), p("a", 1), p("b", 2), { id: "d", orden: 0, canales: [] }], "facebook", new Set(["a"])).map((x) => x.id)).toEqual(["b", "c"]);
});

it("el texto entra en el límite y no corta hashtags", () => {
  expect(textoPara("instagram_feed", { texto: "Hola", hashtags: ["#a", "#b"] })).toBe("Hola\n\n#a #b");
  const largo = textoPara("pulsolook_trabajo", { texto: "x".repeat(790), hashtags: ["#abc", "#barberia"] });
  expect(largo.length).toBeLessThanOrEqual(800);
  expect(largo.endsWith("#abc")).toBe(true);
  expect(textoPara("facebook", { texto: "Hola", hashtags: [] }, "https://x.com/a")).toBe("Hola\n\nhttps://x.com/a");
});

it("el enlace dice de qué red y pieza vino", () => {
  expect(enlaceMedido("https://noxpory.com/academias/guias", "facebook", "fade-uno")).toBe("https://noxpory.com/academias/guias?utm_source=facebook&utm_medium=social&utm_campaign=fade-uno");
});

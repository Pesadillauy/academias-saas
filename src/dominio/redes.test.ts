import { expect, it } from "vitest";
import { comoLlegar, normalizarLocal } from "./ficha-local";
import { enlacesRedes, leerRedes, normalizarRedes, publicacionInstagram, vitrinaInstagram } from "./redes";

it("acepta las formas habituales de escribir cada dato", () => {
  expect(normalizarRedes({ instagram: "https://www.instagram.com/fade.lab/?hl=es", whatsapp: "+598 99 123-456", sitio: "https://fadelab.uy" }))
    .toEqual({ instagram: "fade.lab", whatsapp: "59899123456", sitio: "https://fadelab.uy/" });
  expect(normalizarRedes({ instagram: "@fadelab", tiktok: "tiktok.com/@fade.lab?lang=es", sitio: "fadelab.uy/turnos" }))
    .toEqual({ instagram: "fadelab", tiktok: "fade.lab", sitio: "https://fadelab.uy/turnos" });
});
it("entiende los distintos enlaces de Facebook", () => {
  const fb = (facebook: string) => normalizarRedes({ facebook }).facebook;
  expect(fb("https://m.facebook.com/fadelab/?ref=x")).toBe("fadelab");
  expect(fb("https://www.facebook.com/profile.php?id=1000123&sk=about")).toBe("profile.php?id=1000123");
  expect(fb("facebook.com/p/Fade-Lab-1000123/")).toBe("p/Fade-Lab-1000123");
  expect(fb("fadelab")).toBe("fadelab");
  expect(fb("https://facebook.com.otro.com/fadelab")).toBeUndefined();
  expect(fb("https://www.facebook.com/")).toBeUndefined();
});
it("lo guardado se vuelve a leer igual", () => {
  for (const facebook of ["fadelab", "profile.php?id=1000123", "p/Fade-Lab-1000123", "share/1AbC"]) {
    const r = normalizarRedes({ facebook, instagram: "a", publicaciones: ["p/ABCdef_1-2", "reel/XYZ12345"], muro_instagram: false });
    expect(r.facebook).toBe(facebook);
    expect(normalizarRedes(r)).toEqual(r);
  }
});
it("nunca arma enlaces con datos inválidos", () => {
  expect(enlacesRedes({ instagram: "a b", whatsapp: "099123456", sitio: "javascript:alert(1)", facebook: "javascript:alert(1)", tiktok: "<b>" })).toEqual([]);
  expect(enlacesRedes({ sitio: "https://banco.com@otro.com" })).toEqual([]);
  expect(enlacesRedes({ instagram: "https://www.instagram.com/p/ABCdef123/" })).toEqual([]);
  expect(enlacesRedes(null)).toEqual([]);
});
it("reconoce publicaciones y reels de Instagram", () => {
  expect(publicacionInstagram("https://www.instagram.com/p/ABCdef_1-2/?igsh=x")).toBe("p/ABCdef_1-2");
  expect(publicacionInstagram("https://www.instagram.com/fadelab/reel/XYZ12345/")).toBe("reel/XYZ12345");
  for (const v of ["https://www.instagram.com/fadelab/", "https://otro.com/p/ABCdef123/", 'p/ABC"onload=x']) expect(publicacionInstagram(v)).toBe("");
});
it("avisa qué corregir y respeta si no quieren mostrar el muro", () => {
  const fd = new FormData();
  fd.set("instagram", "@fadelab");
  expect(leerRedes(fd)).toEqual({ redes: { instagram: "fadelab", muro_instagram: false } });
  expect(vitrinaInstagram({ instagram: "fadelab", muro_instagram: false })).toBeNull();
  expect(vitrinaInstagram({ instagram: "fadelab" })).toEqual({ usuario: "fadelab", publicaciones: [] });
  fd.append("publicacion", "https://otro.com/x");
  expect(leerRedes(fd)).toHaveProperty("error");
});
it("el local descarta lo inválido y arma cómo llegar", () => {
  expect(normalizarLocal({ ciudad: " ", fotos: ["javascript:1", 'https://a.com/x");'] })).toBeNull();
  const l = normalizarLocal({ direccion: "18 de Julio 1234", ciudad: "Montevideo", fotos: ["https://a.com/x.webp"] });
  expect(l).toEqual({ direccion: "18 de Julio 1234", ciudad: "Montevideo", fotos: ["https://a.com/x.webp"] });
  expect(comoLlegar(l)).toBe("https://www.google.com/maps/search/?api=1&query=18%20de%20Julio%201234%2C%20Montevideo");
  expect(comoLlegar(normalizarLocal({ horario: "Lunes" }))).toBeNull();
});

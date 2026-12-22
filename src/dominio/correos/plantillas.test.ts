import { describe, expect, it } from "vitest";
import { armarCorreo } from "./plantillas";

describe("armarCorreo", () => {
  it("escapa lo que escriben los usuarios", () => {
    const c = armarCorreo({ tipo: "entrega", aprobada: false, practica: "Fade\r\nBcc: x@x.com", feedback: '<img src=x onerror="a()">', url: "https://pulsolook.com/aula/1?a=1&b=2" });
    expect(c.html).not.toContain("<img");
    expect(c.html).toContain("&#60;img");
    expect(c.asunto).toBe("Tu docente te pidió rehacer: Fade Bcc: x@x.com");
    expect(c.texto).toContain("https://pulsolook.com/aula/1?a=1&b=2");
  });
  it("no inventa feedback cuando no hay", () => {
    expect(armarCorreo({ tipo: "entrega", aprobada: true, practica: "Fade", feedback: null, url: "https://x.y" }).texto).not.toContain("escribió");
  });
});

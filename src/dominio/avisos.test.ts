import { describe, expect, it } from "vitest";
import { armarAviso } from "./avisos";

const base = { actor: "a1", nombre: "Ana", trabajo: null, texto: null };

describe("armarAviso", () => {
  it("un mensaje abre la conversación y reemplaza al anterior de la misma persona", () => {
    expect(armarAviso({ ...base, tipo: "mensaje", texto: "¿Tenés turno?" })).toEqual({ titulo: "Ana", cuerpo: "¿Tenés turno?", ruta: "/mensajes?con=a1", tema: "chat-a1" });
    expect(armarAviso({ ...base, tipo: "mensaje", trabajo: "t1" }).cuerpo).toBe("Te compartió un trabajo");
  });
  it("los me gusta de un trabajo comparten tema y llevan al trabajo", () => {
    const uno = armarAviso({ ...base, tipo: "gusta", trabajo: "t1" }), otro = armarAviso({ ...base, actor: "b2", nombre: "Beto", tipo: "gusta", trabajo: "t1" });
    expect(uno.tema).toBe(otro.tema);
    expect(uno.ruta).toBe("/trabajo/t1");
  });
  it("si te aceptan abre la conversación y si se anotan lleva a tus publicaciones", () => {
    expect(armarAviso({ ...base, tipo: "postulacion_aceptada" }).ruta).toBe("/mensajes?con=a1");
    expect(armarAviso({ ...base, tipo: "postulacion" }).ruta).toBe("/oportunidades/mias");
  });
  it("sin nombre dice Alguien", () => {
    expect(armarAviso({ ...base, nombre: " ", tipo: "seguidor" }).cuerpo).toBe("Alguien empezó a seguirte");
  });
});

import { describe, expect, it } from "vitest";
import { leer } from "../../scripts/idiomas/diccionario.cjs";
import { traducir } from "../../scripts/idiomas/traducir.cjs";
import { traducirDatos, traducirMensaje } from "./datos";
import { elegirIdioma } from "./idioma";

describe("elegirIdioma", () => {
  it("manda el enlace, después lo elegido y después el celular", () => {
    expect(elegirIdioma("/pt/guias", "pulso_idioma=es", "es")).toBe("pt");
    expect(elegirIdioma("/guias", "a=1; pulso_idioma=es", "pt-BR,pt;q=0.9")).toBe("es");
    expect(elegirIdioma("/", undefined, "pt-BR,pt;q=0.9,es;q=0.5")).toBe("pt");
  });
  it("lo demás va en español", () => {
    expect(elegirIdioma("/", undefined, "en-US,pt;q=0.5")).toBe("es");
    expect(elegirIdioma("/ptolomeo", "pulso_idioma=fr", undefined)).toBe("es");
  });
});

describe("diccionario", () => {
  it("conserva los datos y los saltos de línea de cada texto", () => {
    const partes = (s: string) => (s.match(/\{\d+\}|⏎/g) ?? []).sort().join(" ");
    const mal = Object.entries(leer() as Record<string, string>).filter(([es, pt]) => partes(es.split("::").at(-1)!) !== partes(pt));
    expect(mal).toEqual([]);
  });
});

describe("traducir", () => {
  const d = { Hola: "Olá", "Hola {0}": "Olá, {0}", voto: "voto", "x.ts::curso": "aula", curso: "aula" };
  it("el español queda igual y se suma el portugués", () => {
    const { codigo } = traducir("const f = (n: string) => `Hola ${n}`;", "x.ts", d);
    expect(codigo).toContain("__pt() ? `Olá, ${n}` : `Hola ${n}`");
  });
  it("lo que se arma al cargar el archivo se lee después", () => {
    expect(traducir('const A = { t: "Hola" };', "x.ts", d).codigo).toContain("get t() {");
    expect(traducir('const A = "Hola";', "x.ts", d).fijos).toHaveLength(1);
  });
  it("una palabra suelta puede ser un valor interno: solo cambia en el archivo anotado", () => {
    expect(traducir('const f = () => "curso";', "y.ts", d).codigo).not.toContain("aula");
    expect(traducir('const f = () => "curso";', "x.ts", d).codigo).toContain("aula");
  });
});

describe("textos de la base", () => {
  it("traduce lo nuestro y deja lo que escriben las personas", () => {
    expect(traducirDatos([{ titulo: "Uñas", rubros: { nombre: "Uñas" } }], "cursos")).toEqual([{ titulo: "Uñas", rubros: { nombre: "Unhas" } }]);
  });
  it("los errores con datos adentro", () => {
    expect(traducirMensaje("El plan no tiene precio en UYU")).toBe("O plano não tem preço em UYU");
    expect(traducirMensaje("otra cosa")).toBe("otra cosa");
  });
});

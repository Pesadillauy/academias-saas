import { describe, expect, it } from "vitest";
import { completarMencion, mencionEnCurso, partirTexto } from "./menciones";

describe("menciones", () => {
  it("enlaza etiquetas y personas y conserva el texto", () => {
    const texto = "Fade con @ana.nunez. #Barbería y listo";
    const partes = partirTexto(texto);
    expect(partes.map((p) => p.texto).join("")).toBe(texto);
    expect(partes.filter((p) => p.href).map((p) => p.href)).toEqual(["/perfil/ana.nunez", "/comunidad?tag=Barber%C3%ADa"]);
  });
  it("no toma un correo como mención", () => {
    expect(partirTexto("escribime a hola@ejemplo.com").every((p) => !p.href)).toBe(true);
  });
  it("detecta y completa la mención que se está escribiendo", () => {
    expect(mencionEnCurso("gracias @an")).toBe("an");
    expect(mencionEnCurso("gracias @ana listo")).toBeNull();
    expect(mencionEnCurso("hola@an")).toBeNull();
    expect(completarMencion("gracias @an", "ana.nunez")).toBe("gracias @ana.nunez ");
  });
});

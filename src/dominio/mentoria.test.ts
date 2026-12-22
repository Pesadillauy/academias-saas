import { describe, expect, it } from "vitest";
import { aTiempo, docenteAusente, porDia, puedeCancelar, situacion, type Reserva } from "./mentoria";

const r: Reserva = { estado: "confirmada", inicia_en: "2027-01-10T15:00:00Z", termina_en: "2027-01-10T15:30:00Z", vence_en: "2027-01-05T10:30:00Z", docente_entro_en: null, alumno_entro_en: null };
const a = (f: string) => Date.parse(f);

describe("situacion", () => {
  it("la sala abre 10 minutos antes y cierra 15 después", () => {
    expect(situacion(r, a("2027-01-10T14:49:59Z"))).toBe("proxima");
    expect(situacion(r, a("2027-01-10T14:50:00Z"))).toBe("abierta");
    expect(situacion(r, a("2027-01-10T15:45:00Z"))).toBe("abierta");
    expect(situacion(r, a("2027-01-10T15:45:01Z"))).toBe("terminada");
  });
  it("sin pagar, el horario se guarda hasta que vence", () => {
    expect(situacion({ ...r, estado: "pendiente" }, a("2027-01-05T10:29:00Z"))).toBe("por_pagar");
    expect(situacion({ ...r, estado: "pendiente" }, a("2027-01-05T10:31:00Z"))).toBe("vencida");
  });
});

describe("plazos", () => {
  it("se cambia hasta 24 horas antes", () => {
    expect(aTiempo(r, a("2027-01-09T14:59:00Z"))).toBe(true);
    expect(aTiempo(r, a("2027-01-09T15:01:00Z"))).toBe(false);
  });
  it("se cancela con devolución hasta que empieza", () => {
    expect(puedeCancelar(r, a("2027-01-10T14:59:00Z"))).toBe(true);
    expect(puedeCancelar(r, a("2027-01-10T15:00:00Z"))).toBe(false);
    expect(puedeCancelar({ ...r, estado: "por_devolver" }, a("2027-01-09T00:00:00Z"))).toBe(false);
  });
  it("si el docente no entra se puede pedir el dinero, por una semana", () => {
    expect(docenteAusente(r, a("2027-01-10T15:10:00Z"))).toBe(false);
    expect(docenteAusente(r, a("2027-01-10T15:16:00Z"))).toBe(true);
    expect(docenteAusente({ ...r, docente_entro_en: r.inicia_en }, a("2027-01-10T15:16:00Z"))).toBe(false);
    expect(docenteAusente(r, a("2027-01-18T15:00:00Z"))).toBe(false);
  });
});

describe("porDia", () => {
  it("el día depende de la zona de quien mira", () => {
    const h = ["2027-01-11T01:00:00Z", "2027-01-11T13:00:00Z"];
    expect(porDia(h, "America/Montevideo").map((d) => d.dia)).toEqual(["2027-01-10", "2027-01-11"]);
    expect(porDia(h, "Europe/Madrid")).toHaveLength(1);
  });
});

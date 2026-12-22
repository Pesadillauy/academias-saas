import { describe, expect, it, vi } from "vitest";
import { procesarUnaVez, type RegistroEventos } from "./idempotencia";

function memoria() {
  const fila: { existe: boolean; procesado: boolean; error?: string } = { existe: false, procesado: false };
  const registro: RegistroEventos = {
    async registrar() {
      const estado = !fila.existe ? "nuevo" : fila.procesado ? "procesado" : "pendiente";
      fila.existe = true;
      return estado;
    },
    async terminar(error) {
      fila.procesado = !error;
      fila.error = error;
    },
  };
  return { fila, registro };
}

describe("procesarUnaVez", () => {
  it("aplica el evento una sola vez aunque el proveedor lo repita", async () => {
    const { registro } = memoria();
    const aplicar = vi.fn(async () => {});
    expect(await procesarUnaVez(registro, aplicar)).toEqual({ duplicado: false });
    expect(await procesarUnaVez(registro, aplicar)).toEqual({ duplicado: true });
    expect(aplicar).toHaveBeenCalledTimes(1);
  });
  it("si falla, guarda el error y el reintento lo vuelve a aplicar", async () => {
    const { fila, registro } = memoria();
    const aplicar = vi.fn(async () => {}).mockRejectedValueOnce(new Error("base caída"));
    await expect(procesarUnaVez(registro, aplicar)).rejects.toThrow("base caída");
    expect(fila).toMatchObject({ procesado: false, error: "base caída" });
    expect(await procesarUnaVez(registro, aplicar)).toEqual({ duplicado: false });
    expect(fila.procesado).toBe(true);
  });
  it("retoma un evento que quedó registrado y sin aplicar", async () => {
    const { registro } = memoria();
    await registro.registrar();
    const aplicar = vi.fn(async () => {});
    await procesarUnaVez(registro, aplicar);
    expect(aplicar).toHaveBeenCalledTimes(1);
  });
});

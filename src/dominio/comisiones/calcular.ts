import { aplicarBps } from "@/dominio/dinero";

export interface EntradaComision {
  /** Monto cobrado al alumno, en centavos. */
  brutoCentavos: number;
  /** Comisión de la plataforma según el plan del creador (bps). */
  comisionPlanBps: number;
  /** Comisión cobrada por Mercado Pago / Stripe, en centavos (la informa el proveedor). */
  comisionProveedorCentavos: number;
  /** Quién absorbe la comisión del proveedor. Supuesto #3: el creador. */
  proveedorLaAbsorbe?: "creador" | "plataforma";
}

export interface ResultadoComision {
  brutoCentavos: number;
  comisionProveedorCentavos: number;
  comisionPlataformaCentavos: number;
  netoCreadorCentavos: number;
  comisionBpsAplicada: number;
}

/**
 * Reparte un cobro entre proveedor, plataforma y creador.
 * La comisión de plataforma se calcula sobre la venta neta: bruto menos lo que cobró la pasarela.
 */
export function calcularComision(e: EntradaComision): ResultadoComision {
  if (!Number.isInteger(e.brutoCentavos) || e.brutoCentavos < 0) throw new Error("Bruto inválido");
  if (!Number.isInteger(e.comisionProveedorCentavos) || e.comisionProveedorCentavos < 0) throw new Error("Comisión del proveedor inválida");
  if (e.comisionPlanBps < 0 || e.comisionPlanBps > 10_000) throw new Error("Comisión fuera de rango");
  const absorbe = e.proveedorLaAbsorbe ?? "creador";
  const plataforma = aplicarBps(Math.max(0, e.brutoCentavos - e.comisionProveedorCentavos), e.comisionPlanBps);
  const descuentoCreador = absorbe === "creador" ? e.comisionProveedorCentavos : 0;
  const neto = Math.max(0, e.brutoCentavos - plataforma - descuentoCreador);
  return {
    brutoCentavos: e.brutoCentavos,
    comisionProveedorCentavos: e.comisionProveedorCentavos,
    comisionPlataformaCentavos: plataforma,
    netoCreadorCentavos: neto,
    comisionBpsAplicada: e.comisionPlanBps,
  };
}

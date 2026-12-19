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
 * La comisión de plataforma se calcula sobre el bruto.
 */
export function calcularComision(e: EntradaComision): ResultadoComision {
  if (!Number.isInteger(e.brutoCentavos) || e.brutoCentavos < 0) throw new Error("Bruto inválido");
  if (e.comisionPlanBps < 0 || e.comisionPlanBps > 10_000) throw new Error("Comisión fuera de rango");
  const absorbe = e.proveedorLaAbsorbe ?? "creador";
  const plataforma = aplicarBps(e.brutoCentavos, e.comisionPlanBps);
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

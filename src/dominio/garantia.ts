import type { Modalidad } from "./ficha";

/** Garantía de los cursos online de pago único. Tiene que entrar en `planes.dias_retencion`, así el dinero sigue retenido. */
export const DIAS_GARANTIA = 7, PORCENTAJE_GARANTIA = 20;

/** Cuántos módulos se pueden completar sin perder la garantía. Nunca el curso entero. */
export const modulosEnGarantia = (total: number) => Math.max(0, Math.min(Math.ceil((total * PORCENTAJE_GARANTIA) / 100), total - 1));

export const finGarantia = (compra: string) => new Date(Date.parse(compra) + DIAS_GARANTIA * 86400000);

export type FaltaGarantia = "presencial" | "vencida" | "avanzo" | "repetida";
/** Por qué un pedido no entra en la garantía, o null si entra. `hechos`: módulos completados hasta el momento del pedido. */
export function faltaGarantia(p: { compra: string; pedido: string; hechos: number; total: number; modalidad: Modalidad; devueltaAntes: boolean }): FaltaGarantia | null {
  if (p.modalidad !== "online") return "presencial";
  if (Date.parse(p.pedido) > finGarantia(p.compra).getTime()) return "vencida";
  if (p.hechos > modulosEnGarantia(p.total)) return "avanzo";
  return p.devueltaAntes ? "repetida" : null;
}

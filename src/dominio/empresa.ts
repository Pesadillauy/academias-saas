import { rutValido } from "./pedidos";

/** Datos de quien opera PulsoLook y lo que tiene que facturar. Puro, sin IO. */
export interface Empresa { razon_social: string; rut: string; domicilio: string; correo: string; factura_desde: string | null }

export type Concepto = "comision_curso" | "comision_mentoria" | "comision_tienda" | "plan" | "publicidad";
export const CONCEPTOS: Record<Concepto, string> = {
  comision_curso: "Comisión por venta de cursos", comision_mentoria: "Comisión por mentorías", comision_tienda: "Comisión por ventas en la tienda",
  plan: "Plan mensual", publicidad: "Publicidad",
};

/** Fila de la función `facturacion` de la base. Las comisiones van sumadas por mes; planes y publicidad, de a un cobro. */
export interface Factura {
  concepto: Concepto; fecha: string | null; receptor: string; razon_social: string | null; documento: string | null; domicilio: string | null; correo: string | null;
  moneda: string; operaciones: number; vendido_centavos: number; importe_centavos: number;
}

export function leerEmpresa(fd: FormData): { datos: Empresa } | { error: string } {
  const texto = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const razon_social = texto("razon_social", 120), rut = texto("rut", 20).replace(/[\s.-]/g, ""), domicilio = texto("domicilio", 200), correo = texto("correo", 120), desde = texto("factura_desde", 10);
  if (razon_social.length < 2) return { error: "Escribí el nombre o razón social de la empresa" };
  if (!rutValido(rut)) return { error: "Revisá el RUT: son 12 números" };
  if (domicilio.length < 5) return { error: "Escribí el domicilio de la empresa" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return { error: "Revisá el correo de la empresa" };
  if (desde && (!/^\d{4}-\d{2}-\d{2}$/.test(desde) || Number.isNaN(Date.parse(desde)))) return { error: "Revisá la fecha desde la que facturás" };
  return { datos: { razon_social, rut, domicilio, correo, factura_desde: desde || null } };
}

/** e-Factura si quien recibe tiene RUT; si no, e-Ticket. Un importe negativo es una devolución: nota de crédito. Null si no hay nada que emitir. */
export function comprobante(f: Pick<Factura, "documento" | "importe_centavos">): string | null {
  if (Number(f.importe_centavos) === 0) return null;
  const tipo = rutValido((f.documento ?? "").replace(/^\D*/, "").replace(/[\s.-]/g, "")) ? "e-Factura" : "e-Ticket";
  return Number(f.importe_centavos) < 0 ? `Nota de crédito de ${tipo}` : tipo;
}

/** Suma por moneda, en el orden en que aparecen. */
export function totalesFacturas(filas: Pick<Factura, "moneda" | "importe_centavos">[]) {
  const t = new Map<string, number>();
  for (const f of filas) t.set(f.moneda, (t.get(f.moneda) ?? 0) + Number(f.importe_centavos));
  return [...t].map(([moneda, centavos]) => ({ moneda, centavos }));
}

/** Planilla para Excel en español: punto y coma, coma decimal. Un texto que Excel tomaría por fórmula lleva un apóstrofo y el RUT va con su nombre, para que no lo redondee. */
export function planilla(filas: Factura[]): string {
  const celda = (v: string | null) => { const s = (v ?? "").replace(/\s+/g, " "); return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  const numero = (c: number) => (Number(c) / 100).toFixed(2).replace(".", ",");
  const dia = (f: string | null) => (f ? new Date(f).toLocaleDateString("en-CA", { timeZone: "America/Montevideo" }) : null);
  return "\uFEFF" + [
    "Comprobante;Concepto;Fecha del cobro;Cliente;Razón social;Documento;Domicilio;Correo;Moneda;Ventas;Vendido;Importe a facturar",
    ...filas.filter((f) => comprobante(f)).map((f) => [celda(comprobante(f)), celda(CONCEPTOS[f.concepto]), celda(dia(f.fecha)), celda(f.receptor), celda(f.razon_social), celda(f.documento?.replace(/^\d+$/, "RUT $&") ?? null), celda(f.domicilio), celda(f.correo),
      f.moneda, f.operaciones, numero(f.vendido_centavos), numero(f.importe_centavos)].join(";")),
  ].join("\r\n");
}

/** Reglas de retiro para mostrar en pantalla. La base aplica las mismas al pedirlo (0010). */
export const TIPOS_CUENTA = ["caja_ahorro", "cuenta_corriente", "billetera", "otra"] as const;
export const NOMBRE_TIPO_CUENTA: Record<(typeof TIPOS_CUENTA)[number], string> = {
  caja_ahorro: "Caja de ahorro", cuenta_corriente: "Cuenta corriente", billetera: "Billetera virtual", otra: "Otra",
};

export type EstadoRetiro = "solicitada" | "aprobada" | "procesando" | "pagada" | "rechazada";
export const ESTADO_RETIRO = {
  solicitada: ["En revisión", "azul"], aprobada: ["Aprobado", "azul"], procesando: ["Procesando", "ambar"], pagada: ["Pagado", "verde"], rechazada: ["Rechazado", "rojo"],
} as const satisfies Record<EstadoRetiro, readonly [string, string]>;

export const retiroAbierto = (estado: EstadoRetiro) => estado !== "pagada" && estado !== "rechazada";

export interface Retiro { moneda: string; monto_centavos: number; estado: EstadoRetiro; creado_en: string }

export interface EntradaRetiro {
  moneda: string;
  disponibleCentavos: number;
  minimoCentavos: number;
  diasEntreRetiros: number;
  retiros: Retiro[];
  ahora: Date;
}

export type Impedimento = "deuda" | "sin_saldo" | "minimo" | "frecuencia";
export interface ResultadoRetiro {
  /** Disponible menos lo ya pedido y sin pagar. Negativo: deuda a compensar con próximas ventas. */
  retirableCentavos: number;
  comprometidoCentavos: number;
  proximoRetiro: Date | null;
  impedimento: Impedimento | null;
}

export function evaluarRetiro(e: EntradaRetiro): ResultadoRetiro {
  const vigentes = e.retiros.filter((r) => r.moneda === e.moneda && r.estado !== "rechazada");
  const comprometidoCentavos = vigentes.filter((r) => retiroAbierto(r.estado)).reduce((s, r) => s + Number(r.monto_centavos), 0);
  const retirableCentavos = e.disponibleCentavos - comprometidoCentavos;
  const ultimo = Math.max(0, ...vigentes.map((r) => Date.parse(r.creado_en)));
  const desde = ultimo ? new Date(ultimo + e.diasEntreRetiros * 86_400_000) : null;
  const proximoRetiro = desde && desde > e.ahora ? desde : null;
  const impedimento: Impedimento | null =
    e.disponibleCentavos < 0 ? "deuda" : retirableCentavos <= 0 ? "sin_saldo" : retirableCentavos < e.minimoCentavos ? "minimo" : proximoRetiro ? "frecuencia" : null;
  return { retirableCentavos, comprometidoCentavos, proximoRetiro, impedimento };
}

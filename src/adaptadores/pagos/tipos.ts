export type ProveedorPago = "demo" | "mercadopago" | "stripe";

/** Tope de cuotas para compras únicas con Mercado Pago. En Uruguay solo aparecen si la cuenta que cobra ofrece "cuotas sin interés" (el costo es de quien vende). */
export const CUOTAS_MAXIMAS = 12;

export interface ItemCheckout {
  ordenId: string;
  titulo: string;
  montoCentavos: number;
  moneda: string;
  compradorEmail?: string;
  /** "unico" para cursos, "recurrente" para planes. */
  modalidad: "unico" | "recurrente";
  intervalo?: "mes" | "anio";
  urlExito: string;
  urlFallo: string;
  urlWebhook: string;
}

export interface ResultadoCheckout {
  idExterno: string;
  urlPago: string;
}

/** Evento de pago normalizado: lo único que conoce el resto del sistema. */
export interface EventoPago {
  idEvento: string;             // para idempotencia
  tipo: "pago_aprobado" | "pago_rechazado" | "reembolso" | "contracargo" | "suscripcion_actualizada" | "ignorado";
  ordenId?: string;             // external_reference / metadata.orden_id
  idPagoExterno?: string;
  idSuscripcionExterna?: string;
  estadoSuscripcion?: "activa" | "en_mora" | "cancelada";
  periodoFin?: string;
  montoCentavos?: number;
  moneda?: string;
  comisionProveedorCentavos?: number;
  crudo: unknown;
}

export interface AdaptadorPagos {
  readonly nombre: ProveedorPago;
  crearCheckout(item: ItemCheckout): Promise<ResultadoCheckout>;
  /** Verifica firma y normaliza. Lanza si la firma es inválida. */
  interpretarWebhook(req: { cuerpo: string; headers: Headers; url: URL }): Promise<EventoPago>;
}

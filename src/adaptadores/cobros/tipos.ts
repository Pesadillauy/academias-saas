/**
 * Cobro repartido: el comprador le paga al vendedor en su propia cuenta y la comisión
 * de PulsoLook se separa en el mismo pago. PulsoLook nunca recibe el dinero del vendedor.
 */
export interface Credenciales { acceso: string; refresco: string; venceEn: string; cuenta: string }

export interface PagoVendedor {
  id: string;
  estado: "aprobado" | "pendiente" | "rechazado" | "reembolsado";
  pedidoId: string | null;
  montoCentavos: number;
  moneda: string;
  /** Lo que cobró el medio de pago, sin contar la comisión de PulsoLook. */
  costoCentavos: number;
}

export interface CobroPedido {
  pedidoId: string;
  titulo: string;
  montoCentavos: number;
  comisionCentavos: number;
  moneda: string;
  compradorEmail?: string;
  venceEn: string;
  urlVuelta: string;
  urlWebhook: string;
}

export interface AdaptadorCobros {
  readonly nombre: "demo" | "mercadopago";
  /** Faltan datos de la aplicación: todavía no se pueden conectar cuentas. */
  readonly listo: boolean;
  /** Clave con la que se cifran las credenciales guardadas. */
  readonly secreto: string;
  urlConexion(p: { estado: string; desafio: string; vuelta: string }): string;
  conectar(p: { codigo: string; verificador: string; vuelta: string }): Promise<Credenciales>;
  renovar(refresco: string): Promise<Credenciales>;
  crearCobro(acceso: string, c: CobroPedido): Promise<{ idExterno: string; urlPago: string }>;
  leerPago(acceso: string, id: string): Promise<PagoVendedor>;
  /** Pagos de un pedido, el más nuevo primero. */
  pagosDe(acceso: string, pedidoId: string): Promise<PagoVendedor[]>;
  devolver(acceso: string, idPago: string): Promise<void>;
  /** Verifica la firma y devuelve qué pago avisan, o null si es otra cosa. Lanza si la firma no vale. */
  leerAviso(p: { cuerpo: string; headers: Headers; url: URL }): { idPago: string } | null;
}

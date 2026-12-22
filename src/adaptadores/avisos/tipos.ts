export interface Celular { endpoint: string; p256dh: string; auth: string }
export interface ClavesAvisos { publica: string; privada: string }
export interface AdaptadorAvisos {
  crearClaves(): ClavesAvisos;
  /** "vencido": ese celular ya no recibe avisos y hay que olvidarlo. */
  enviar(c: Celular, contenido: string, claves: ClavesAvisos): Promise<"enviado" | "vencido">;
}

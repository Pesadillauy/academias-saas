export interface Sala { idExterno: string; url: string }
export interface TokenSala { url: string; token?: string }
export type EventoVivo = { idEvento: string; sala: string; crudo: unknown } & (
  | { tipo: "sala_abierta" }
  | { tipo: "participante_salio"; perfilId?: string; segundos: number }
  | { tipo: "grabacion_lista"; grabacionId: string; duracionSeg: number }
);

export interface AdaptadorVivo {
  readonly nombre: "demo" | "daily";
  crearSala(opts: { sesionId: string; capacidad: number; grabar: boolean; expiraEn: Date }): Promise<Sala>;
  tokenParticipante(opts: { sala: string; perfilId: string; nombre: string; esAnfitrion: boolean; grabar: boolean; expiraEn: Date }): Promise<TokenSala>;
  /** URL temporal para que el proveedor de video importe la grabación. */
  urlGrabacion(grabacionId: string): Promise<string>;
  /** Valida la firma y normaliza el evento. null = evento que no nos interesa. */
  interpretarWebhook(cuerpo: string, headers: Headers): Promise<EventoVivo | null>;
}

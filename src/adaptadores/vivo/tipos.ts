export interface Sala { idExterno: string; url: string }
export interface TokenSala { url: string; token?: string }
export interface EventoVivo {
  idEvento: string;
  tipo: "participante_entro" | "participante_salio" | "grabacion_lista" | "sesion_finalizada";
  salaIdExterno: string;
  perfilId?: string;
  minutos?: number;
  urlGrabacion?: string;
}

export interface AdaptadorVivo {
  readonly nombre: "demo" | "daily";
  crearSala(opts: { sesionId: string; capacidad: number; grabar: boolean; expiraEn: Date }): Promise<Sala>;
  tokenParticipante(opts: { sala: string; perfilId: string; nombre: string; esAnfitrion: boolean; expiraEn: Date }): Promise<TokenSala>;
  interpretarWebhook(cuerpo: string, headers: Headers): Promise<EventoVivo | null>;
}

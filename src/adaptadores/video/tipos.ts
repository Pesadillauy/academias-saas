export interface SubidaDirecta { idSubida: string; urlSubida: string }
export interface Reproduccion { tipo: "mux" | "url"; playbackId?: string; token?: string; url?: string }
export interface EventoVideo { idEvento: string; idExterno: string; playbackId?: string; estado: "procesando" | "listo" | "error"; duracionSeg?: number; idSubida?: string }

export interface AdaptadorVideo {
  readonly nombre: "demo" | "mux";
  crearSubidaDirecta(opts: { origenCors: string }): Promise<SubidaDirecta>;
  /** Credencial de reproducción de corta duración (solo se llama si el usuario tiene acceso). */
  reproduccion(asset: { playback_id: string | null; id_externo: string | null }): Promise<Reproduccion>;
  interpretarWebhook(cuerpo: string, headers: Headers): Promise<EventoVideo | null>;
}

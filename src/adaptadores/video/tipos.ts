export interface SubidaDirecta { idSubida: string; urlSubida: string }
export interface Reproduccion { tipo: "mux" | "url"; playbackId?: string; token?: string; url?: string }
export interface EventoVideo {
  idEvento: string; tipo: string;
  /** Id propio (video_assets.id) que se mandó al crear el video. */
  referencia: string;
  idExterno?: string; playbackId?: string; estado: "procesando" | "listo" | "error"; duracionSeg?: number; crudo: unknown;
}

export interface AdaptadorVideo {
  readonly nombre: "demo" | "mux";
  /** false en demo: no hay dónde subir ni procesar archivos. */
  readonly admiteSubidas: boolean;
  crearSubidaDirecta(opts: { origenCors: string; referencia: string }): Promise<SubidaDirecta>;
  /** Importa un video que ya está en una URL (grabaciones de la sala en vivo). */
  importar(opts: { url: string; referencia: string }): Promise<{ idExterno: string }>;
  /** Credencial de reproducción de corta duración (solo se llama si el usuario tiene acceso). */
  reproduccion(asset: { playback_id: string | null; id_externo: string | null }): Promise<Reproduccion>;
  /** Valida la firma y normaliza el evento. null = evento que no nos interesa. */
  interpretarWebhook(cuerpo: string, headers: Headers): Promise<EventoVideo | null>;
}

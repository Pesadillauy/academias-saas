import type { AdaptadorVideo } from "./tipos";

const sinSubidas = () => Promise.reject(new Error("Configurá un proveedor de video para subir archivos."));

/** Video de muestra público para desarrollo. También reproduce los módulos cargados con una URL propia. */
export const videoDemo: AdaptadorVideo = {
  nombre: "demo",
  admiteSubidas: false,
  crearSubidaDirecta: sinSubidas,
  importar: sinSubidas,
  async reproduccion(asset) {
    return { tipo: "url", url: asset.playback_id?.startsWith("http") ? asset.playback_id : "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4" };
  },
  async interpretarWebhook() {
    return null;
  },
};

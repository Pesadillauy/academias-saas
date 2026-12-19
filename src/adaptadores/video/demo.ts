import type { AdaptadorVideo } from "./tipos";

/** Video de muestra público para desarrollo. */
export const videoDemo: AdaptadorVideo = {
  nombre: "demo",
  async crearSubidaDirecta() {
    return { idSubida: `demo_${crypto.randomUUID()}`, urlSubida: "about:blank" };
  },
  async reproduccion(asset) {
    return { tipo: "url", url: asset.playback_id?.startsWith("http") ? asset.playback_id : "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4" };
  },
  async interpretarWebhook() {
    return null;
  },
};

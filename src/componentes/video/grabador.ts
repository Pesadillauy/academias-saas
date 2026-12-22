import { conBase } from "@/lib/rutas";
import { SubidaPorPartes, pedirSubida } from "./subida";

const RUTA = conBase("/api/video/subida");
const FORMATOS = ["video/mp4;codecs=avc1,mp4a.40.2", "video/webm;codecs=h264,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];

/** Graba la clase desde el dispositivo docente y la sube mientras ocurre. */
export class Grabador {
  private constructor(private video: string, private grabadora: MediaRecorder, private subida: SubidaPorPartes) {}

  static disponible() {
    return typeof MediaRecorder !== "undefined" && FORMATOS.some((f) => MediaRecorder.isTypeSupported(f));
  }

  static async iniciar(sesion: string, medio: MediaStream) {
    const { video, url } = await pedirSubida(RUTA, { op: "vivo", sesion });
    try {
      const subida = new SubidaPorPartes(url);
      const grabadora = new MediaRecorder(medio, { mimeType: FORMATOS.find((f) => MediaRecorder.isTypeSupported(f)), videoBitsPerSecond: 1_000_000, audioBitsPerSecond: 64_000 });
      grabadora.ondataavailable = (e) => subida.agregar(e.data);
      grabadora.start(4000);
      return new Grabador(video, grabadora, subida);
    } catch (e) {
      await pedirSubida(RUTA, { op: "fallo", video }).catch(() => {});
      throw e;
    }
  }

  /** La grabación no se va a completar (se cerró la pestaña). */
  abandonar() {
    if (this.grabadora.state !== "inactive") this.grabadora.stop();
    void pedirSubida(RUTA, { op: "fallo", video: this.video }, true).catch(() => {});
  }

  /** Detiene la grabación y completa la subida. Llamar antes de apagar la cámara. */
  async terminar() {
    try {
      if (this.grabadora.state !== "inactive") {
        const fin = new Promise<void>((r) => this.grabadora.addEventListener("stop", () => r(), { once: true }));
        this.grabadora.stop();
        await fin;
      }
      await this.subida.terminar();
      await pedirSubida(RUTA, { op: "listo", video: this.video });
    } catch (e) {
      await pedirSubida(RUTA, { op: "fallo", video: this.video }).catch(() => {});
      throw e;
    }
  }
}

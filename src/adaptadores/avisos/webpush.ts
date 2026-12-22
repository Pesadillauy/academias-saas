import webpush, { WebPushError } from "web-push";
import type { AdaptadorAvisos } from "./tipos";

/** Estándar Web Push: el contenido viaja cifrado y solo lo lee el celular. */
export const avisosWebPush: AdaptadorAvisos = {
  crearClaves() {
    const { publicKey, privateKey } = webpush.generateVAPIDKeys();
    return { publica: publicKey, privada: privateKey };
  },
  async enviar({ endpoint, p256dh, auth }, contenido, { publica, privada }) {
    try {
      await webpush.sendNotification({ endpoint, keys: { p256dh, auth } }, contenido, {
        vapidDetails: { subject: "https://noxpory.com/academias", publicKey: publica, privateKey: privada },
        TTL: 86400, urgency: "high", timeout: 8000,
      });
      return "enviado";
    } catch (e) {
      if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) return "vencido";
      throw e;
    }
  },
};

import type { AdaptadorVivo } from "./tipos";

/** Sala demo con Jitsi público (sin cuenta). Solo para desarrollo. */
export const vivoDemo: AdaptadorVivo = {
  nombre: "demo",
  async crearSala({ sesionId }) {
    const id = `academias-demo-${sesionId.slice(0, 8)}`;
    return { idExterno: id, url: `https://meet.jit.si/${id}` };
  },
  async tokenParticipante({ sala, nombre }) {
    return { url: `https://meet.jit.si/${sala}#userInfo.displayName=%22${encodeURIComponent(nombre)}%22` };
  },
  async urlGrabacion() {
    throw new Error("Las salas de prueba no se graban.");
  },
  async interpretarWebhook() {
    return null;
  },
};

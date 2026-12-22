"use client";
import { activarCelular, claveAvisos, desactivarCelular } from "@/acciones/avisos";
import { conBase } from "@/lib/rutas";

const MARCA = "pulsolook:celular";
export type EstadoAvisos = "apagado" | "activo" | "bloqueado" | "instalar" | "sin-soporte";

const registro = () => navigator.serviceWorker.getRegistration(conBase("/"));
const recordar = (persona: string | null) => { try { if (persona) localStorage.setItem(MARCA, persona); else localStorage.removeItem(MARCA); } catch {} };
const recordada = () => { try { return localStorage.getItem(MARCA); } catch { return null; } };

export async function estadoAvisos(): Promise<EstadoAvisos> {
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
    // iPhone y iPad (que se presenta como Mac con pantalla táctil) los habilitan recién con PulsoLook en la pantalla de inicio.
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    return apple && !matchMedia("(display-mode: standalone)").matches ? "instalar" : "sin-soporte";
  }
  if (Notification.permission === "denied") return "bloqueado";
  const activa = Notification.permission === "granted" && recordada() && await (await registro())?.pushManager.getSubscription();
  return activa ? "activo" : "apagado";
}

async function suscribir(): Promise<PushSubscriptionJSON> {
  const r = await navigator.serviceWorker.register(conBase("/sw.js"), { updateViaCache: "none" });
  // No sirve `serviceWorker.ready`: en la portada (/academias, sin barra final) nunca responde.
  const nuevo = r.active ? null : r.installing ?? r.waiting;
  if (nuevo) await new Promise<void>((listo, fallo) => nuevo.addEventListener("statechange", () => {
    if (nuevo.state === "activated") listo();
    if (nuevo.state === "redundant") fallo(new Error("No se instaló"));
  }));
  const { pushManager } = r;
  const actual = await pushManager.getSubscription();
  if (actual) return actual.toJSON();
  const clave = await claveAvisos();
  if (!clave) throw new Error("Sin clave de avisos");
  return (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave })).toJSON();
}

/** Tiene que llamarse desde un toque: el navegador solo pregunta por el permiso en ese momento. */
export async function activarAvisos(): Promise<{ estado: EstadoAvisos; error?: string }> {
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") return { estado: permiso === "denied" ? "bloqueado" : "apagado" };
  try {
    const { persona, error } = await activarCelular(await suscribir());
    if (!persona) return { estado: "apagado", error };
    recordar(persona);
    return { estado: "activo" };
  } catch {
    return { estado: "apagado", error: "No pudimos activarlos en este navegador. Probá de nuevo o usá Chrome." };
  }
}

export async function apagarAvisos(): Promise<{ error?: string }> {
  const r = await desactivarCelular();
  if (r.error) return r;
  recordar(null);
  await (await (await registro())?.pushManager.getSubscription())?.unsubscribe().catch(() => false);
  return {};
}

/** Una vez por visita: los navegadores cambian la dirección del celular cada tanto y hay que volver a guardarla. */
export async function renovarAvisos() {
  const persona = recordada();
  try {
    if (!persona || !("PushManager" in window) || Notification.permission !== "granted" || sessionStorage.getItem(MARCA)) return;
    sessionStorage.setItem(MARCA, "1");
    await activarCelular(await suscribir(), persona);
  } catch {}
}

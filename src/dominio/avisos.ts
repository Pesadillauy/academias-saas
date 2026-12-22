import { rutaTurno, type TipoAviso } from "./actividad";
import { PUNTOS_ACADEMIA, PUNTOS_PERSONA } from "./invitaciones";

export type TipoAvisoCelular = TipoAviso | "mensaje" | "solicitud" | "aceptada" | "ayuda" | "gestion" | `mentoria_${"reservada" | "cambiada" | "cancelada" | "sin_horario" | "devolucion"}` | `pedido_${"nuevo" | "enviado" | "devolucion" | "reembolsado"}`;
export interface AvisoPendiente { tipo: TipoAvisoCelular; actor: string | null; nombre: string; trabajo: string | null; texto: string | null }
/** `tema`: un aviso nuevo del mismo tema reemplaza al anterior en vez de amontonarse. */
export interface AvisoCelular { titulo: string; cuerpo: string; ruta: string; tema: string }

/** Grupos que cada persona puede apagar; coinciden con las columnas de `avisos_preferencias`. */
export const GRUPOS_AVISOS = [
  ["mensajes", "Mensajes, pedidos para escribirte y personas que se anotan"],
  ["comentarios", "Comentarios, respuestas y menciones"],
  ["gusta", "Me gusta y reacciones a tus historias"],
  ["seguidores", "Personas que empiezan a seguirte o llegan por tu invitación"],
  ["turnos", "Turnos: reservas, cambios y recordatorios"],
] as const;

export function armarAviso({ tipo, actor, nombre, trabajo, texto }: AvisoPendiente): AvisoCelular {
  const quien = nombre.trim() || "Alguien";
  const chat = { ruta: "/mensajes?con=" + actor, tema: "chat-" + actor };
  const deTrabajo = { ruta: trabajo ? "/trabajo/" + trabajo : "/actividad", tema: `${tipo}-${trabajo ?? actor}` };
  const mentoria = (cuerpo: string) => ({ titulo: "Mentoría con " + quien, cuerpo, ruta: "/mentorias", tema: "mentoria-" + actor });
  const conTexto = (accion: string) => ({ titulo: `${quien} ${accion}`, cuerpo: texto ?? "" });
  // Cada aviso de turno se queda en pantalla: no reemplaza a otro.
  const deTurno = (accion: string) => ({ titulo: accion, cuerpo: texto ?? "", ruta: rutaTurno(tipo), tema: `${tipo}-${actor}-${texto}` });
  switch (tipo) {
    case "mensaje": return { titulo: quien, cuerpo: texto ?? (trabajo ? "Te compartió un trabajo" : "Te escribió"), ...chat };
    case "solicitud": return { titulo: quien, cuerpo: "Quiere escribirte", ...chat };
    case "aceptada": return { titulo: quien, cuerpo: "Aceptó tu pedido. Ya pueden escribirse.", ...chat };
    case "mentoria_reservada": return mentoria(`Reservó para el ${texto}, hora de Uruguay`);
    case "mentoria_cambiada": return mentoria(`Pasó al ${texto}, hora de Uruguay`);
    case "mentoria_cancelada": return mentoria(`Canceló la del ${texto}`);
    case "mentoria_sin_horario": return mentoria("Elegí otro horario o pedí tu dinero");
    case "mentoria_devolucion": return mentoria("Ya podés leer la corrección de tu trabajo");
    case "pedido_nuevo": return { titulo: "¡Vendiste!", cuerpo: `Pedido ${texto} de ${quien}. Ya está pago.`, ruta: "/vender/ventas", tema: "pedido-" + texto };
    case "pedido_enviado": return { titulo: `Pedido ${texto}`, cuerpo: "Tu pedido va en camino", ruta: "/compras", tema: "pedido-" + texto };
    case "pedido_devolucion": return { titulo: `Pedido ${texto}`, cuerpo: `${quien} pidió la devolución`, ruta: "/vender/ventas", tema: "pedido-" + texto };
    case "pedido_reembolsado": return { titulo: `Pedido ${texto}`, cuerpo: "Te devolvieron el dinero", ruta: "/compras", tema: "pedido-" + texto };
    case "comentario": return { ...conTexto("comentó tu trabajo"), ...deTrabajo };
    case "respuesta": return { ...conTexto("respondió tu comentario"), ...deTrabajo };
    case "mencion": return { ...conTexto("te mencionó"), ...deTrabajo };
    case "desafio": return { titulo: "¡Ganaste el desafío!", cuerpo: "Tu trabajo fue el más votado.", ...deTrabajo };
    case "gusta": return { titulo: "PulsoLook", cuerpo: `A ${quien} le gusta tu trabajo`, ...deTrabajo };
    case "reaccion": return { titulo: "PulsoLook", cuerpo: `${quien} reaccionó ${texto ?? ""} a tu historia`.replace("  ", " "), ruta: "/actividad", tema: "reaccion-" + actor };
    case "postulacion": return { titulo: quien, cuerpo: "Se anotó en lo que publicaste. Mirá su perfil y respondele.", ruta: "/oportunidades/mias", tema: "postulacion-" + actor };
    case "postulacion_aceptada": return { titulo: quien, cuerpo: "Te aceptó. Ya pueden escribirse para arreglar el lugar y la hora.", ...chat };
    // Los manda PulsoLook, no otra persona.
    case "ayuda": return { titulo: "PulsoLook", cuerpo: texto ?? "Tenés un mensaje", ruta: "/ayuda/pedidos", tema: "ayuda" };
    case "gestion": return { titulo: "Administración", cuerpo: texto ?? "Hay algo para revisar", ruta: "/admin/cuidado", tema: "gestion" };
    case "turno_nuevo": return deTurno(`${quien} reservó un turno`);
    case "turno_pedido": return deTurno(`${quien} pidió un turno`);
    case "turno_liberado": return deTurno(`${quien} canceló su turno`);
    case "turno_confirmado": return deTurno(`${quien} confirmó tu turno`);
    case "turno_cancelado": return deTurno(`${quien} canceló tu turno`);
    case "turno_recordatorio": return deTurno(`Recordatorio de tu turno con ${quien}`);
    case "seguidor": return { titulo: "PulsoLook", cuerpo: `${quien} empezó a seguirte`, ruta: "/perfil/" + actor, tema: "seguidor-" + actor };
    case "invitado": return { titulo: `Sumaste ${PUNTOS_PERSONA} puntos`, cuerpo: `${quien} llegó por tu invitación y ya está participando`, ruta: "/invitar", tema: "invitado-" + actor };
    case "invitado_academia": return { titulo: `Sumaste ${PUNTOS_ACADEMIA} puntos`, cuerpo: `La academia de ${quien} publicó su primer curso`, ruta: "/invitar", tema: "invitado-" + actor };
  }
}

import { responderPedido } from "@/acciones/ayuda";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { haceCuanto } from "@/dominio/fecha";

export interface MensajeAyuda { id: string; de_equipo: boolean; texto: string; creado: string }

/** Conversación de un pedido de ayuda, igual para quien pide y para Administración. */
export function Hilo({ pedido, mensajes, equipo, persona, cerrado, puedeEscribir = true }: { pedido: string; mensajes: MensajeAyuda[]; equipo: boolean; persona: string; cerrado: boolean; puedeEscribir?: boolean }) {
  const ahora = new Date().getTime();
  return (
    <>
      <ol className="pedido-hilo">
        {mensajes.map((m) => <li key={m.id} data-mio={m.de_equipo === equipo || undefined}><small>{m.de_equipo ? "PulsoLook" : equipo ? persona : "Vos"} · {haceCuanto(m.creado, ahora)}</small>{m.texto}</li>)}
      </ol>
      {puedeEscribir && (
        <form action={responderPedido} className="ayuda-form">
          <input type="hidden" name="id" value={pedido} />
          <label>{cerrado ? "Este pedido está cerrado. Si escribís, se vuelve a abrir." : "Tu respuesta"}<textarea name="texto" rows={4} maxLength={2000} required /></label>
          <BotonEnvio textoCargando="Enviando…">Enviar</BotonEnvio>
        </form>
      )}
      {!cerrado && <form action={responderPedido} className="mt-3"><input type="hidden" name="id" value={pedido} /><input type="hidden" name="cerrar" value="1" /><button className="enlace-denunciar">Cerrar el pedido, ya está resuelto</button></form>}
    </>
  );
}

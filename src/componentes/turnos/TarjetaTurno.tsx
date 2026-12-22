import Link from "@/componentes/ui/Enlace";
import type { ReactNode } from "react";
import { cancelarTurno, confirmarTurno } from "@/acciones/turnos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Avatar } from "@/componentes/ui/Avatar";
import { Icono } from "@/componentes/ui/Icono";
import { formatearMonto } from "@/dominio/dinero";
import { comoLlegar } from "@/dominio/ficha-local";
import { horaDe } from "@/dominio/turnos";
import { duenio, type Turno } from "@/lib/turnos";
import "./turnos.css";

/** Un turno. `atiende`: lo ve quien da el servicio; si no, quien lo reservó. */
export function TarjetaTurno({ t, atiende, ahora, agenda, nuevo }: { t: Turno; atiende: boolean; ahora: number; /** Nombre de la agenda, cuando se mezclan varias. */ agenda?: string; nuevo?: boolean }) {
  const d = duenio(t.turnos_agendas), zona = t.turnos_agendas.zona, futuro = Date.parse(t.inicia) > ahora, vigente = t.estado !== "cancelado";
  const persona = atiende ? { nombre: t.perfiles?.nombre || t.cliente_nombre || "Miembro", foto: t.perfiles?.avatar_url, href: t.perfiles && "/perfil/" + (t.perfiles.usuario || t.perfiles.id) } : { nombre: d.nombre, foto: d.foto, href: d.href };
  const lugar = [d.local?.direccion, d.local?.ciudad].filter(Boolean).join(", "), mapa = comoLlegar(d.local);
  const chat = atiende ? t.cliente : t.turnos_agendas.perfiles?.id;
  const nombre: ReactNode = <><Avatar nombre={persona.nombre} foto={persona.foto} t={32} />{persona.nombre}</>;
  return (
    <li className="turno" data-estado={t.estado} data-nuevo={nuevo || undefined}>
      <div className="turno-hora"><time dateTime={t.inicia}>{horaDe(t.inicia, zona)}</time><small>a {horaDe(t.termina, zona)}</small></div>
      <div className="turno-datos">
        <h3>{t.servicio}</h3>
        {persona.href ? <Link className="turno-persona" href={persona.href}>{nombre}</Link> : <span className="turno-persona">{nombre}</span>}
        <p>{[t.precio_centavos ? formatearMonto({ centavos: Number(t.precio_centavos), moneda: t.moneda }) : "Precio a consultar", agenda].filter(Boolean).join(" · ")}</p>
        {t.nota && <p>“{t.nota}”</p>}
        {!atiende && vigente && lugar && <p className="turno-lugar"><Icono n="lugar" t={16} />{mapa ? <a href={mapa} target="_blank" rel="noopener noreferrer">{lugar}</a> : lugar}</p>}
        {t.estado === "pendiente" && <p className="turno-estado">{!futuro ? "Quedó sin confirmar" : atiende ? "Espera que lo confirmes" : "Falta que lo confirmen"}</p>}
        {t.estado === "cancelado" && <p className="turno-estado">Cancelado{t.motivo && `: ${t.motivo}`}</p>}
        {futuro && vigente && (
          <div className="turno-botones">
            {atiende && t.estado === "pendiente" && <form action={confirmarTurno}><input type="hidden" name="turno" value={t.id} /><BotonEnvio textoCargando="Confirmando…">Confirmar</BotonEnvio></form>}
            {chat && <Link className="turno-boton" href={"/mensajes?con=" + chat}>Mensaje</Link>}
            <details>
              <summary className="turno-boton">Cancelar</summary>
              <form action={cancelarTurno}>
                <input type="hidden" name="turno" value={t.id} /><input type="hidden" name="desde" value={atiende ? "agenda" : "turnos"} />
                {t.cliente && <label>Motivo (opcional)<input name="motivo" maxLength={300} /></label>}
                <BotonEnvio variante="peligro" textoCargando="Cancelando…">Cancelar este turno</BotonEnvio>
              </form>
            </details>
          </div>
        )}
      </div>
    </li>
  );
}

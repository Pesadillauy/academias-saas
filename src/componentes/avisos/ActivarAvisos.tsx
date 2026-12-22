"use client";
import Link from "@/componentes/ui/Enlace";
import { useEffect, useState, useTransition } from "react";
import { probarAvisos } from "@/acciones/avisos";
import { Icono } from "@/componentes/ui/Icono";
import { activarAvisos, apagarAvisos, estadoAvisos, type EstadoAvisos } from "./suscripcion";

const DESPUES = "pulsolook:avisos-despues";
const TEXTOS: Record<EstadoAvisos, [string, string]> = {
  apagado: ["Enterate en el momento", "Te avisamos en este dispositivo aunque PulsoLook esté cerrado."],
  activo: ["Los avisos están activados", "Este dispositivo recibe avisos aunque PulsoLook esté cerrado."],
  bloqueado: ["Los avisos están bloqueados", "Abrí los ajustes de este sitio en tu navegador, permití las notificaciones y volvé a entrar."],
  instalar: ["Agregá PulsoLook a tu pantalla de inicio", "En iPhone y iPad los avisos llegan solo desde ahí. Después abrilo desde el ícono nuevo e ingresá con tu cuenta para activarlos."],
  "sin-soporte": ["Este navegador no recibe avisos", "Probá desde Chrome, Edge o Firefox actualizado."],
};

/** `invitacion`: versión que se puede cerrar y aparece solo si hay algo para hacer. */
export function ActivarAvisos({ invitacion = false }: { invitacion?: boolean }) {
  const [estado, setEstado] = useState<EstadoAvisos | null>(null);
  const [nota, setNota] = useState<{ texto: string; mal?: boolean } | null>(null);
  const [ocupado, empezar] = useTransition();
  useEffect(() => {
    let sigue = true;
    void estadoAvisos().then((e) => {
      let cerrada = false;
      try { cerrada = invitacion && !!localStorage.getItem(DESPUES); } catch {}
      if (sigue && !cerrada) setEstado(e);
    });
    return () => { sigue = false; };
  }, [invitacion]);
  if (!estado || (invitacion && !nota && estado !== "apagado" && estado !== "instalar")) return null;

  const activar = () => empezar(async () => {
    const r = await activarAvisos();
    setEstado(r.estado);
    setNota(r.error ? { texto: r.error, mal: true } : r.estado === "activo" && invitacion ? { texto: "Listo. Elegís cuáles recibir en Editar perfil." } : null);
  });
  const apagar = () => empezar(async () => {
    const { error } = await apagarAvisos();
    setNota(error ? { texto: error, mal: true } : null);
    if (!error) setEstado("apagado");
  });
  const probar = () => empezar(async () => {
    const { error } = await probarAvisos();
    setNota(error ? { texto: error, mal: true } : { texto: "Te mandamos uno. Puede tardar unos segundos." });
  });
  const [titulo, texto] = TEXTOS[estado];
  return (
    <aside className="activar-avisos" data-estado={estado}>
      <Icono n="campana" t={24} />
      <div>
        <h2>{titulo}</h2>
        <p>{texto}</p>
        {estado === "apagado" && <button className="boton-seguir" onClick={activar} disabled={ocupado}>{ocupado ? "Activando…" : "Activar avisos"}</button>}
        {estado === "instalar" && <Link className="boton-seguir" href="/instalar">Ver los pasos</Link>}
        {estado === "activo" && !invitacion && <><button className="boton-seguir" onClick={probar} disabled={ocupado}>Mandar uno de prueba</button><button className="apagar" onClick={apagar} disabled={ocupado}>Apagar en este dispositivo</button></>}
        <p role="status" data-mal={nota?.mal || undefined}>{nota?.texto}</p>
      </div>
      {invitacion && <button className="cerrar" aria-label="Ahora no" onClick={() => { try { localStorage.setItem(DESPUES, "1"); } catch {} setEstado(null); setNota(null); }}><Icono n="cerrar" /></button>}
    </aside>
  );
}

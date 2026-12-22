"use client";
import Link from "@/componentes/ui/Enlace";
import { usePathname } from "next/navigation";
import { Icono } from "@/componentes/ui/Icono";
import { conBase } from "@/lib/rutas";
import { cerrarInvitacion, instalar, useInstalacion } from "./useInstalacion";

/** Franja sobre la barra de abajo, solo en el inicio y en el celular. */
export function InvitarInstalar() {
  const inst = useInstalacion();
  const ruta = usePathname();
  if (!inst?.invitar || ruta !== "/") return null;
  return (
    <aside className="invitar" aria-label="Instalar PulsoLook">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={conBase("/app/icono-192.png")} alt="" width={40} height={40} />
      <p><strong>Instalá PulsoLook</strong>Queda con su ícono</p>
      {inst.directa ? <button className="boton" onClick={instalar}>Instalar</button> : <Link className="boton" href="/instalar">Ver cómo</Link>}
      <button className="invitar-cerrar" onClick={cerrarInvitacion} aria-label="Ahora no"><Icono n="cerrar" t={18} /></button>
    </aside>
  );
}

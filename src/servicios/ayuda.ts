import "server-only";
import { after } from "next/server";
import { avisar } from "@/servicios/correo";

/** Avisa por correo que hay una respuesta de PulsoLook, sin copiar lo que dice. */
export function avisarAyuda(perfil: string, clave: string) {
  after(() => avisar(perfil, "ayuda-" + clave, { tipo: "ayuda", ruta: "/ayuda/pedidos" }));
}

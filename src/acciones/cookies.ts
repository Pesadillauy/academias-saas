"use server";
import { cookies } from "next/headers";
import { COOKIE_PERMISO, DURACION_PERMISO, duracionEnlace } from "@/dominio/cookies";
import { COOKIE_GUSTOS } from "@/dominio/gustos";
import { codigoValido, COOKIE_INVITACION } from "@/dominio/invitaciones";
import { COOKIE_LLEGADAS, leerLlegadas, sumarLlegada } from "@/dominio/origen";
import { BASE_PATH } from "@/lib/rutas";
import { sinAnuncios } from "@/servicios/llegadas";

/** Guarda la respuesta al aviso de cookies y la aplica a lo que ya había en el navegador. */
export async function elegirCookies(si: boolean, anuncio?: string) {
  const galletas = await cookies();
  const base = { path: BASE_PATH || "/", sameSite: "lax", secure: process.env.NODE_ENV === "production" } as const;
  const permiso = si === true ? "si" : "no";
  const enlace = { ...base, httpOnly: true, ...duracionEnlace(permiso) };
  galletas.set(COOKIE_PERMISO, permiso, { ...base, maxAge: DURACION_PERMISO });

  const antes = leerLlegadas(galletas.get(COOKIE_LLEGADAS)?.value);
  const llegadas = permiso === "si" ? leerLlegadas(sumarLlegada(antes, String(anuncio ?? ""))) : await sinAnuncios(antes);
  if (llegadas.length) galletas.set(COOKIE_LLEGADAS, llegadas.join(","), enlace);
  else if (antes.length) galletas.delete({ name: COOKIE_LLEGADAS, path: base.path });

  const codigo = galletas.get(COOKIE_INVITACION)?.value;
  if (codigoValido(codigo)) galletas.set(COOKIE_INVITACION, codigo, enlace);
  if (permiso === "no" && galletas.has(COOKIE_GUSTOS)) galletas.delete({ name: COOKIE_GUSTOS, path: base.path });
}

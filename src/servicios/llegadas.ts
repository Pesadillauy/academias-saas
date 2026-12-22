import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_PERMISO, conAnuncio, duracionEnlace } from "@/dominio/cookies";
import { COOKIE_LLEGADAS, leerLlegadas, sumarLlegada } from "@/dominio/origen";
import { env } from "@/lib/env";
import { BASE_PATH, urlSitio } from "@/lib/rutas";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Quien arma la vista previa al compartir un enlace no es una visita. */
const ROBOT = /bot|crawl|spider|preview|WhatsApp|facebookexternalhit/i;

/** Anota quién trajo a esta persona y la lleva a destino. Si algo falla, igual llega a la página. */
export async function llegar(req: NextRequest, enlace: { academia?: string; campana?: string; curso?: string }) {
  const sitio = env.NEXT_PUBLIC_SITIO_URL.includes("localhost") ? req.nextUrl.origin : env.NEXT_PUBLIC_SITIO_URL;
  const respaldo = enlace.academia ? `/a/${encodeURIComponent(enlace.academia)}` : "/";
  const seguir = (destino: string) => {
    const r = NextResponse.redirect(urlSitio(enlace.curso ? `${destino}/${encodeURIComponent(enlace.curso)}` : destino, sitio), 302);
    r.headers.set("Cache-Control", "no-store");
    return r;
  };
  if (req.method !== "GET" || ROBOT.test(req.headers.get("user-agent") ?? "")) return seguir(respaldo);
  const { data: { user } } = await (await crearClienteServidor()).auth.getUser();
  const previas = leerLlegadas(req.cookies.get(COOKIE_LLEGADAS)?.value);
  const { data, error } = await crearClienteAdmin().rpc("anotar_llegada", {
    p_academia: enlace.academia ?? null, p_campana: enlace.campana ?? null, p_previas: previas, p_perfil: user?.id ?? null,
  });
  if (error) console.error("[origen]", error.message);
  const llegada = (data as { id: string | null; destino: string }[] | null)?.[0];
  const permiso = req.cookies.get(COOKIE_PERMISO)?.value;
  // Un anuncio se recuerda solo si la persona aceptó las cookies. Si todavía no respondió, el aviso lo guarda cuando acepte.
  if (llegada?.id && !user && enlace.campana && permiso !== "si") return seguir(permiso ? llegada.destino : conAnuncio(llegada.destino, llegada.id));
  const respuesta = seguir(llegada?.destino ?? respaldo);
  if (llegada?.id && !user) {
    respuesta.cookies.set(COOKIE_LLEGADAS, sumarLlegada(previas, llegada.id), { path: BASE_PATH || "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", ...duracionEnlace(permiso) });
  }
  return respuesta;
}

/** De las llegadas de un navegador, las que vienen del enlace de una academia: esas no dependen del permiso de cookies. */
export async function sinAnuncios(ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  const { data } = await crearClienteAdmin().from("llegadas").select("id").in("id", ids).not("academia_id", "is", null);
  return ids.filter((id) => data?.some((l) => l.id === id));
}

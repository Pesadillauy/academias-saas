import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { sacarAnuncio } from "@/dominio/cookies";
import { COOKIE_GUSTOS, leerGustos, rubrosDe } from "@/dominio/gustos";
import { idiomaActual } from "@/idiomas/idioma";
import { faltaAceptar } from "@/lib/aceptacion";
import { anotarInvitacion } from "@/lib/invitaciones";
import { vincularLlegadas } from "@/lib/origen";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Slugs de los rubros que le interesan a quien mira, el más fuerte primero. Vacío = ve una mezcla. */
export const misGustos = cache(async (): Promise<string[]> => {
  const db = await crearClienteServidor();
  // Sin cuenta la base no responde: queda lo que fue tocando en este navegador.
  const { data } = await db.rpc("mis_gustos");
  if (data?.length) return (data as { slug: string }[]).map((g) => g.slug);
  return rubrosDe(leerGustos((await cookies()).get(COOKIE_GUSTOS)?.value));
});

/** true si todavía no le preguntamos qué le interesa. Sin la migración 0017 nunca se pregunta. */
export async function faltaElegir(db: Awaited<ReturnType<typeof crearClienteServidor>>, uid: string): Promise<boolean> {
  const { data } = await db.from("perfiles").select("intereses_en").eq("id", uid).maybeSingle();
  return !!data && data.intereses_en === null;
}

/** Después de ingresar: anota quién invitó, con qué enlace llegó y en qué idioma escribirle. Si falta, primero acepta los textos legales y elige sus intereses. No interrumpe a quien viene por un curso o a cambiar su clave. */
export async function trasIngresar(db: Awaited<ReturnType<typeof crearClienteServidor>>, destino: string): Promise<string> {
  const { ruta: siguiente, anuncio } = sacarAnuncio(destino);
  const { data: { user } } = await db.auth.getUser();
  const falta = !!user && (await faltaAceptar(db, user.id));
  // El anuncio pasa a la cuenta recién cuando aceptó la Política de privacidad, que lo explica. Mientras tanto sigue en la dirección.
  const visita = falta ? undefined : (anuncio ?? user?.user_metadata.anuncio);
  if (user) await Promise.all([anotarInvitacion(db, user), vincularLlegadas(db, visita), db.from("idiomas_perfil").upsert({ perfil_id: user.id, idioma: idiomaActual() })]);
  if (falta && !siguiente.startsWith("/clave-nueva")) return `/aceptar?siguiente=${encodeURIComponent(destino)}`;
  if (/^\/(a|aula|checkout|clave-nueva|intereses|panel|admin)(\/|\?|$)/.test(siguiente)) return siguiente;
  return user && (await faltaElegir(db, user.id)) ? `/intereses?siguiente=${encodeURIComponent(siguiente)}` : siguiente;
}

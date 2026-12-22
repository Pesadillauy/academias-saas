import "server-only";
import { after } from "next/server";
import { adaptadorAvisos, type Celular, type ClavesAvisos } from "@/adaptadores/avisos";
import { armarAviso, type AvisoCelular, type AvisoPendiente } from "@/dominio/avisos";
import { conIdioma } from "@/idiomas/idioma";
import { env } from "@/lib/env";
import { conBase } from "@/lib/rutas";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { idiomasDe } from "@/servicios/idiomas";

let claves: Promise<ClavesAvisos> | undefined;
/** Las claves se crean una sola vez y quedan en la base: cambiarlas dejaría sin avisos a todos los celulares. */
export function clavesAvisos(): Promise<ClavesAvisos> {
  claves ??= (async () => {
    const db = crearClienteAdmin();
    const leer = () => db.from("avisos_claves").select("publica,privada").maybeSingle<ClavesAvisos>();
    const { data } = await leer();
    if (data) return data;
    // Si otro proceso las creó al mismo tiempo, el insert falla y valen las suyas.
    await db.from("avisos_claves").insert(adaptadorAvisos().crearClaves());
    const { data: nuevas, error } = await leer();
    if (!nuevas) throw new Error(error?.message ?? "No se guardaron las claves de avisos");
    return nuevas;
  })();
  claves.catch(() => { claves = undefined; });
  return claves;
}

async function enviar(celular: Celular & { id: string }, aviso: AvisoCelular) {
  try {
    const r = await adaptadorAvisos().enviar(celular, JSON.stringify({ ...aviso, ruta: conBase(aviso.ruta) }), await clavesAvisos());
    if (r === "vencido") await crearClienteAdmin().from("avisos_celulares").delete().eq("id", celular.id);
    return r === "enviado";
  } catch (e) {
    console.error("[avisos]", e instanceof Error ? e.message : e);
    return false;
  }
}

type Tomado = AvisoPendiente & Celular & { celular: string };
export async function vaciarCola() {
  try {
    for (let vuelta = 0; vuelta < 20; vuelta++) {
      const { data, error } = await crearClienteAdmin().rpc("avisos_tomar");
      if (error) throw new Error(error.message);
      const lista = (data ?? []) as Tomado[];
      if (!lista.length) return;
      const { data: duenios } = await crearClienteAdmin().from("avisos_celulares").select("id,persona").in("id", lista.map((t) => t.celular));
      const idiomas = await idiomasDe((duenios ?? []).map((d) => d.persona));
      const idiomaDe = new Map((duenios ?? []).map((d) => [d.id, idiomas.get(d.persona)]));
      await Promise.all(lista.map((t) => enviar({ id: t.celular, endpoint: t.endpoint, p256dh: t.p256dh, auth: t.auth }, conIdioma(idiomaDe.get(t.celular) ?? "es", () => armarAviso(t)))));
    }
  } catch (e) {
    console.error("[avisos]", e instanceof Error ? e.message : e);
  }
}

/** Recordatorio del día anterior. Corre solo, sin que nadie abra la página. */
export async function recordarTurnos() {
  const { data, error } = await crearClienteAdmin().rpc("turnos_recordar");
  if (error) throw new Error(error.message);
  if (data) await vaciarCola();
}

/** Manda lo que la base dejó en la cola, después de responder: nadie espera a que salga el aviso. */
export function despacharAvisos() {
  if (env.SUPABASE_SERVICE_ROLE_KEY) after(vaciarCola);
}

export async function enviarPrueba(persona: string): Promise<boolean> {
  const { data } = await crearClienteAdmin().from("avisos_celulares").select("id,endpoint,p256dh,auth").eq("persona", persona);
  const enviados = await Promise.all((data ?? []).map((c) => enviar(c, { titulo: "PulsoLook", cuerpo: "Listo, los avisos llegan a este celular.", ruta: "/actividad", tema: "prueba" })));
  return enviados.includes(true);
}

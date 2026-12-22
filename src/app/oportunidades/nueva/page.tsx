import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { Edad } from "@/componentes/oportunidades/Edad";
import { Formulario } from "@/componentes/oportunidades/Formulario";
import { Icono } from "@/componentes/ui/Icono";
import { esTipo, TIPOS } from "@/dominio/oportunidades";
import { miZona } from "@/lib/oportunidades";
import { hoy, opcionesFormulario } from "@/lib/oportunidades-form";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Publicar en Modelos y trabajo", robots: { index: false } };

export default async function NuevaOportunidad({ searchParams }: PageProps<"/oportunidades/nueva">) {
  const { tipo } = await searchParams;
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=" + encodeURIComponent("/oportunidades/nueva" + (esTipo(tipo) ? "?tipo=" + tipo : "")));
  const { data: mayor } = await db.rpc("soy_mayor");
  return (
    <section className="vista">
      <Link className="volver" href={esTipo(tipo) ? "/oportunidades/nueva" : "/oportunidades"}>‹ Volver</Link>
      <h1 className="mb-4">{esTipo(tipo) ? TIPOS[tipo].nombre : "¿Qué querés publicar?"}</h1>
      {mayor !== true ? <Edad mayor={mayor} hoy={hoy()} />
        : esTipo(tipo) ? <Formulario tipo={tipo} inicial={await inicial(db, user)} opciones={await opcionesFormulario(db, user.id)} />
          : <nav className="op-tipos" aria-label="Tipo de publicación">{Object.entries(TIPOS).map(([k, t]) => <Link key={k} href={"/oportunidades/nueva?tipo=" + k}><span><strong>{t.nombre}</strong><small>{t.explica}</small></span><Icono n="flecha" /></Link>)}</nav>}
    </section>
  );
}

async function inicial(...args: Parameters<typeof miZona>) {
  const { ciudad, pais } = await miZona(...args);
  return { ciudad: ciudad ?? undefined, pais: pais ?? undefined };
}

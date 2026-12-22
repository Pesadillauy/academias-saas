import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { TarjetaOportunidad } from "@/componentes/oportunidades/Tarjeta";
import { sigueAbierta } from "@/dominio/oportunidades";
import { misPublicadas, type OportunidadPublicada } from "@/lib/oportunidades";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Mis publicaciones y postulaciones", robots: { index: false } };
const RESPUESTA: Record<string, string> = { pendiente: "Esperando respuesta", aceptada: "Te aceptaron", rechazada: "No quedó esta vez" };

export default async function MisOportunidades() {
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/oportunidades/mias");
  const [publicadas, { data: anotadas }] = await Promise.all([
    misPublicadas(db, user.id),
    db.from("postulaciones").select("estado,oportunidades(id,tipo,titulo,negocio,ciudad,zona,fecha,horario,monto_centavos,moneda,periodo,rubros(slug,nombre,nombre_corto,imagen_url))").eq("persona_id", user.id).neq("estado", "retirada")
      .order("creado_en", { ascending: false }).limit(60).returns<{ estado: string; oportunidades: OportunidadPublicada | null }[]>(),
  ]);
  const ahora = new Date().getTime(), visibles = (anotadas ?? []).filter((a) => a.oportunidades);
  return (
    <section className="vista ancha oportunidades">
      <Link className="volver" href="/oportunidades">‹ Modelos y trabajo</Link>
      <h1>Lo que publicaste</h1>
      {publicadas.length ? <div className="op-lista">{publicadas.map((o) => {
        const nuevas = o.postulaciones.filter((p) => p.estado === "pendiente").length;
        return <TarjetaOportunidad key={o.id} o={o} estado={o.oculta ? "En revisión: no se muestra" : nuevas ? (nuevas === 1 ? "1 persona espera tu respuesta" : `${nuevas} personas esperan tu respuesta`) : sigueAbierta(o, ahora) ? "Abierta" : "Cerrada"} />;
      })}</div> : <p>Todavía no publicaste nada.</p>}
      <div className="acciones"><Link className="primary-link" href="/oportunidades/nueva">Publicar</Link></div>
      <h1 className="mt-8">Donde te anotaste</h1>
      {visibles.length ? <div className="op-lista">{visibles.map((a) => <TarjetaOportunidad key={a.oportunidades!.id} o={a.oportunidades!} estado={RESPUESTA[a.estado]} />)}</div> : <p>Todavía no te anotaste en ninguna.</p>}
    </section>
  );
}

import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { Medios } from "@/componentes/red/Medios";
import { Publicar } from "@/componentes/red/Publicar";
import { Icono } from "@/componentes/ui/Icono";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export default async function Historias({ searchParams }: PageProps<"/historias">) {
  const sp = await searchParams;
  const video = sp.tipo === "toma";
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=" + encodeURIComponent(video ? "/historias?tipo=toma" : "/historias"));
  const { data: yo } = await db.from("perfiles").select("nombre,avatar_url").eq("id", user.id).maybeSingle();
  const formato = video ? "toma" : "historia";
  return (
    <section className="vista">
      <nav className="pestanas" aria-label="Formato"><Link aria-current={!video ? "page" : undefined} href="/historias">Historias</Link><Link aria-current={video ? "page" : undefined} href="/historias?tipo=toma">Tomas</Link></nav>
      <div className="linea mt-6"><h1>{video ? "Tomas" : "Historias"}</h1><Link className="primary-link" scroll={false} href={`/historias?tipo=${formato}&crear=1`}><Icono n="mas" t={18} />{video ? "Crear toma" : "Crear historia"}</Link></div>
      <p>{video ? "Videos cortos de técnica." : "Duran 24 horas desde que se aprueban."} Revisamos cada publicación antes de mostrarla.</p>
      <Publicar barra={false} nombre={yo?.nombre ?? ""} foto={yo?.avatar_url} rubros={[]} extras={false} abrir={sp.crear === "1" ? formato : undefined} />
      <Medios video={video} />
    </section>
  );
}

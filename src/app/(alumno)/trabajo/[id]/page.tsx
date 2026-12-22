import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Muro } from "@/componentes/comun/Muro";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Trabajo" };

export default async function Trabajo({ params }: PageProps<"/trabajo/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  return <div className="vista"><Link className="volver" href="/descubrir">Explorar</Link><Muro sp={{}} trabajo={id} /><Suspense fallback={null}><MasDelAutor id={id} /></Suspense></div>;
}

/** Otros trabajos de la misma persona, para seguir recorriendo sin volver al perfil. */
async function MasDelAutor({ id }: { id: string }) {
  const db = await crearClienteServidor();
  const { data: t } = await db.from("trabajos").select("autor,perfiles!trabajos_autor_fkey(nombre)").eq("id", id).maybeSingle();
  if (!t) return null;
  const { data: otros } = await db.from("trabajos").select("id,texto").eq("autor", t.autor).neq("id", id).order("creado", { ascending: false }).limit(6);
  if (!otros?.length) return null;
  const { data: fotos } = await db.storage.from("trabajos").createSignedUrls(otros.map((o) => `${t.autor}/${o.id}.webp`), 3600);
  return (
    <section className="mas-trabajos">
      <h2>Más de <Link href={"/perfil/" + t.autor}>{(t.perfiles as unknown as { nombre: string } | null)?.nombre || "esta persona"}</Link></h2>
      <ul className="perfil-grilla">{otros.map((o, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <li key={o.id}><Link href={"/trabajo/" + o.id}>{fotos?.[i]?.signedUrl ? <img src={fotos[i].signedUrl} alt={o.texto} loading="lazy" /> : <span>{o.texto}</span>}</Link></li>
      ))}</ul>
    </section>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { Muro } from "@/componentes/comun/Muro";

export const metadata = { title: "Trabajo" };

export default async function Trabajo({ params }: PageProps<"/trabajo/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  return <div className="vista"><Link className="volver" href="/descubrir">Explorar</Link><Muro sp={{}} trabajo={id} /></div>;
}

import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { guardarRedesPerfil } from "@/acciones/red";
import { FormularioRedes } from "@/componentes/perfil/FormularioRedes";
import { MensajeError } from "@/componentes/ui/basicos";
import { normalizarLocal } from "@/dominio/ficha-local";
import { normalizarRedes } from "@/dominio/redes";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export default async function RedesPerfil({ searchParams }: PageProps<"/perfil/editar/redes">) {
  const db = await crearClienteServidor(), user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/perfil/editar/redes");
  const [{ data: p, error }, { error: mensaje }] = await Promise.all([
    db.from("perfiles").select("usuario,redes,local_fisico,sitio_perfil,texto_sitio").eq("id", user.id).single(), searchParams,
  ]);
  return (
    <section className="mx-auto max-w-4xl px-4 py-8">
      <Link href={"/perfil/" + (p?.usuario || user.id)}>‹ Mi perfil</Link>
      <h1 className="mt-5 font-display text-2xl font-bold tracking-tight">Redes y local</h1>
      <p className="mb-6 mt-1 text-sm text-suave">Sumá tus redes, tu página y el lugar donde atendés.</p>
      {typeof mensaje === "string" && <div className="mb-4"><MensajeError mensaje={mensaje} /></div>}
      {error || !p ? <p>Esta parte todavía no está disponible. Volvé a intentarlo en unos minutos.</p>
        : <FormularioRedes accion={guardarRedesPerfil} redes={normalizarRedes({ ...p.redes, sitio: p.sitio_perfil })} local={normalizarLocal(p.local_fisico)} textoSitio={p.texto_sitio ?? ""} />}
    </section>
  );
}

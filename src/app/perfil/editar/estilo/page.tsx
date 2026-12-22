import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { editarEstilo } from "@/acciones/red";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { EditorEstilo } from "@/componentes/tema/EditorEstilo";
import { MensajeError, Tarjeta } from "@/componentes/ui/basicos";
import { estiloDeRubro, normalizarEstilo, SECCIONES_PERFIL, seccionesVisibles } from "@/dominio/estilo";
import { listarRubros } from "@/lib/catalogo";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export default async function EstiloPerfil({ searchParams }: PageProps<"/perfil/editar/estilo">) {
  const db = await crearClienteServidor(), user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/perfil/editar/estilo");
  const [{ data: p, error }, rubros, sp] = await Promise.all([
    db.from("perfiles").select("nombre,usuario,oficio,avatar_url,portada_perfil,estilo").eq("id", user.id).single(), listarRubros(), searchParams,
  ]);
  const estilo = normalizarEstilo(p?.estilo);
  return (
    <section className="mx-auto max-w-5xl px-4 py-8">
      <Link href={"/perfil/" + (p?.usuario || user.id)}>‹ Mi perfil</Link>
      <h1 className="mt-5 font-display text-2xl font-bold tracking-tight">El estilo de tu perfil</h1>
      <p className="mb-6 mt-1 text-sm text-suave">Elegí tus colores y qué mostrar primero. Las fotos se cambian en <Link className="underline" href="/perfil/editar">Editar perfil</Link>.</p>
      {sp.error && <div className="mb-4"><MensajeError mensaje="No pudimos guardar el estilo. Volvé a intentarlo." /></div>}
      {error || !p ? <p>El estilo propio todavía no está disponible. Volvé a intentarlo en unos minutos.</p> : (
        <Tarjeta className="p-4 sm:p-6">
          <form action={editarEstilo} className="space-y-8">
            <EditorEstilo
              persona
              inicial={estilo}
              puntos={rubros.map((r) => ({ slug: r.slug, nombre: r.nombre, estilo: estiloDeRubro(r) }))}
              secciones={SECCIONES_PERFIL}
              visibles={seccionesVisibles(estilo, SECCIONES_PERFIL)}
              nombre={p.nombre || "Miembro"}
              detalle={p.oficio || undefined}
              logo={p.avatar_url}
              portada={p.portada_perfil}
            />
            <div className="flex flex-wrap items-center gap-3">
              <BotonEnvio>Guardar estilo</BotonEnvio>
              {p.estilo && <BotonEnvio variante="secundario" name="op" value="quitar" className="min-h-11">Volver al estilo de PulsoLook</BotonEnvio>}
            </div>
          </form>
        </Tarjeta>
      )}
    </section>
  );
}

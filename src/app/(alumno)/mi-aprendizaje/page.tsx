import { ActualizarVivos } from "@/componentes/vivo/ActualizarVivos";
import { EnCurso } from "@/componentes/vivo/EnCurso";
import { conBase } from "@/lib/rutas";
import Link from "@/componentes/ui/Enlace";
import { BotonLink, Encabezado, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Mi aprendizaje" };

export default async function MiAprendizaje() {
  const supabase = await crearClienteServidor();
  const user = await usuarioActual();
  const uid = user!.id;
  const [{ data: ins }, { data: hechos }, { data: certs }, { data: badges }, { data: perfil }, { data: opinadas }] = await Promise.all([
    supabase.from("inscripciones").select("curso_id, completado_en, cursos(titulo, slug, estado, portada_url, academias(nombre, slug), rubros(*), modulos(count))").eq("perfil_id", uid).eq("estado", "activa").order("creado_en", { ascending: false }),
    supabase.from("modulos_completados").select("curso_id").eq("perfil_id", uid),
    supabase.from("certificados").select("codigo, cursos(titulo)").eq("perfil_id", uid),
    supabase.from("perfil_badges").select("badges(nombre, icono_url)").eq("perfil_id", uid),
    supabase.from("perfiles").select("nombre, puntos_reputacion").eq("id", uid).single(),
    supabase.from("resenas").select("curso_id").eq("perfil_id", uid),
  ]);
  const completados = new Map<string, number>();
  (hechos ?? []).forEach((h) => completados.set(h.curso_id, (completados.get(h.curso_id) ?? 0) + 1));
  type Fila = { curso_id: string; completado_en: string | null; cursos: { titulo: string; slug: string; estado: string; portada_url: string | null; academias: { nombre: string; slug: string }; rubros: { imagen_url?: string | null } | null; modulos: { count: number }[] } };
  const conOpinion = new Set((opinadas ?? []).map((o) => o.curso_id));
  const porOpinar = ((ins ?? []) as unknown as Fila[]).filter((i) => i.cursos.estado === "publicado" && completados.has(i.curso_id) && !conOpinion.has(i.curso_id)).slice(0, 3);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Encabezado titulo={`Hola, ${perfil?.nombre ?? ""}`} subtitulo={`Tenés ${perfil?.puntos_reputacion ?? 0} puntos de reputación`} accion={<div className="flex flex-wrap gap-2"><BotonLink href="/mentorias" variante="secundario">Mentorías</BotonLink><BotonLink href="/explorar" variante="secundario">Explorar más cursos</BotonLink></div>} />
      <ActualizarVivos />
      <EnCurso cursos={(ins??[]).map(i=>i.curso_id)} />
      {!(ins ?? []).length ? (
        <Vacio titulo="Todavía no empezaste ningún curso" accion={<BotonLink href="/explorar">Explorar cursos</BotonLink>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {(ins as unknown as Fila[]).map((i) => {
            const total = i.cursos.modulos[0]?.count ?? 0;
            const ok = completados.get(i.curso_id) ?? 0;
            return (
              <Link key={i.curso_id} href={`/aula/${i.curso_id}`}>
                <Tarjeta className="flex gap-4 p-4 transition hover:shadow-md">
                  {(i.cursos.portada_url || i.cursos.rubros?.imagen_url) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={conBase((i.cursos.portada_url || i.cursos.rubros?.imagen_url)!)} alt="" className="h-20 w-28 shrink-0 rounded-lg object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                  <p className="text-xs text-suave">{i.cursos.academias.nombre}</p>
                  <p className="font-semibold">{i.cursos.titulo}</p>
                  <div className="mt-3 h-2 rounded-full bg-stone-200"><div className="h-2 rounded-full bg-acento" style={{ width: `${total ? (ok / total) * 100 : 0}%` }} /></div>
                  <p className="mt-1 text-xs text-suave">{i.completado_en ? "Completado" : `${ok} de ${total} módulos`}</p>
                  </div>
                </Tarjeta>
              </Link>
            );
          })}
        </div>
      )}
      {porOpinar.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-xl font-semibold">¿Cómo te está yendo?</h2>
          <p className="mt-1 text-sm text-suave">Tu opinión ayuda a otras personas a elegir.</p>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm">{porOpinar.map((i) => <li key={i.curso_id}><Link className="inline-flex min-h-11 items-center rounded-lg border border-borde bg-tarjeta px-4 font-medium" href={`/a/${i.cursos.academias.slug}/${i.cursos.slug}#opiniones`}>Opinar sobre {i.cursos.titulo}</Link></li>)}</ul>
        </section>
      )}
      {((certs ?? []).length > 0 || (badges ?? []).length > 0) && (
        <section className="mt-10 grid gap-6 md:grid-cols-2">
          <div>
            <h2 className="font-display text-xl font-semibold">Certificados</h2>
            <ul className="mt-3 space-y-2 text-sm">{(certs ?? []).map((c) => <li key={c.codigo}><Link className="underline" href={`/certificados/${c.codigo}`}>{(c.cursos as unknown as { titulo: string }).titulo}</Link></li>)}</ul>
            {(certs ?? []).length > 0 && <Link className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-borde bg-tarjeta px-4 text-sm font-medium" href="/perfil/editar/curriculum">Armar mi currículum</Link>}
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold">Insignias</h2>
            <ul className="mt-3 flex flex-wrap gap-2 text-sm">{(badges ?? []).map((b, i) => <li key={i} className="rounded-full bg-amber-100 px-3 py-1">{(b.badges as unknown as { nombre: string }).nombre}</li>)}</ul>
          </div>
        </section>
      )}
    </div>
  );
}

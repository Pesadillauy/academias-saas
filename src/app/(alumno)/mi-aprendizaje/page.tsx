import { ActualizarVivos } from "@/componentes/vivo/ActualizarVivos";
import { EnCurso } from "@/componentes/vivo/EnCurso";
import { conBase } from "@/lib/rutas";
import Link from "next/link";
import { BotonLink, Encabezado, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Mi aprendizaje" };

export default async function MiAprendizaje() {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user!.id;
  const [{ data: ins }, { data: hechos }, { data: certs }, { data: badges }, { data: perfil }] = await Promise.all([
    supabase.from("inscripciones").select("curso_id, completado_en, cursos(titulo, portada_url, academias(nombre), rubros(*), modulos(count))").eq("perfil_id", uid).eq("estado", "activa").order("creado_en", { ascending: false }),
    supabase.from("modulos_completados").select("curso_id").eq("perfil_id", uid),
    supabase.from("certificados").select("codigo, cursos(titulo)").eq("perfil_id", uid),
    supabase.from("perfil_badges").select("badges(nombre, icono_url)").eq("perfil_id", uid),
    supabase.from("perfiles").select("nombre, puntos_reputacion").eq("id", uid).single(),
  ]);
  const completados = new Map<string, number>();
  (hechos ?? []).forEach((h) => completados.set(h.curso_id, (completados.get(h.curso_id) ?? 0) + 1));
  type Fila = { curso_id: string; completado_en: string | null; cursos: { titulo: string; portada_url: string | null; academias: { nombre: string }; rubros: { imagen_url?: string | null } | null; modulos: { count: number }[] } };
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Encabezado titulo={`Hola, ${perfil?.nombre ?? ""}`} subtitulo={`Tenés ${perfil?.puntos_reputacion ?? 0} puntos de reputación`} accion={<BotonLink href="/explorar" variante="secundario">Explorar más cursos</BotonLink>} />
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
      {((certs ?? []).length > 0 || (badges ?? []).length > 0) && (
        <section className="mt-10 grid gap-6 md:grid-cols-2">
          <div>
            <h2 className="font-display text-xl font-semibold">Certificados</h2>
            <ul className="mt-3 space-y-2 text-sm">{(certs ?? []).map((c) => <li key={c.codigo}><Link className="underline" href={`/certificados/${c.codigo}`}>{(c.cursos as unknown as { titulo: string }).titulo}</Link></li>)}</ul>
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold">Badges</h2>
            <ul className="mt-3 flex flex-wrap gap-2 text-sm">{(badges ?? []).map((b, i) => <li key={i} className="rounded-full bg-amber-100 px-3 py-1">{(b.badges as unknown as { nombre: string }).nombre}</li>)}</ul>
          </div>
        </section>
      )}
    </div>
  );
}

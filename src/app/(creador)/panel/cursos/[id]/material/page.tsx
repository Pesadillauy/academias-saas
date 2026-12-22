import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { adaptadorVideo } from "@/adaptadores/video";
import { EditorMaterial } from "@/componentes/armador/EditorMaterial";
import { Guion } from "@/componentes/armador/Guion";
import { Vidriera } from "@/componentes/armador/Vidriera";
import { SubirVideo } from "@/componentes/creador/SubirVideo";
import { BotonLink, Encabezado, Etiqueta, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { Icono } from "@/componentes/ui/Icono";
import { consejosDe } from "@/contenido/ensenar";
import { esquemaClase, guionClase, pendientesCurso, type Recurso } from "@/dominio/armador";
import { normalizarFicha } from "@/dominio/ficha";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata: Metadata = { title: "Material del curso" };

interface Curso {
  id: string; titulo: string; slug: string; estado: string; portada_url: string | null; ficha: unknown; rubros: { slug: string; imagen_url?: string | null } | null;
  modulos: { id: string; orden: number; titulo: string; recursos: unknown; video_asset_id: string | null }[];
}

export default async function MaterialCurso({ params, searchParams }: PageProps<"/panel/cursos/[id]/material">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const supabase = await crearClienteServidor();
  const [{ data }, { data: esEquipo }] = await Promise.all([
    supabase.from("cursos").select("id, titulo, slug, estado, portada_url, ficha, rubros(*), modulos(id, orden, titulo, recursos, video_asset_id)").eq("id", id).maybeSingle(),
    supabase.rpc("es_staff_curso", { p_curso: id }),
  ]);
  if (!data || !esEquipo) notFound();
  const curso = data as unknown as Curso, modulos = [...curso.modulos].sort((a, b) => a.orden - b.orden);
  const { data: material } = await supabase.from("material_modulo").select("modulo_id, clase").in("modulo_id", modulos.map((m) => m.id));
  const clases = new Map((material ?? []).map((m) => [m.modulo_id as string, esquemaClase.safeParse(m.clase).data ?? null]));
  const ficha = normalizarFicha(curso.ficha), subidas = adaptadorVideo().admiteSubidas;
  const pendientes = pendientesCurso({ portada: !!curso.portada_url, ficha: ficha.logros.length > 0 && ficha.para_quien.length > 0, clases: modulos.map((m) => ({ video: !!m.video_asset_id })) });
  const listos = pendientes.filter((p) => p.listo).length;

  return (
    <div className="max-w-4xl space-y-8">
      <Encabezado titulo={curso.titulo} subtitulo="Material para grabar y publicar" accion={<BotonLink href={`/panel/cursos/${curso.id}`} variante="secundario" className="min-h-11">Ir al editor del curso</BotonLink>} />
      {sp.nuevo === "1" && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Tu curso ya está creado como borrador: todavía no lo ve nadie. Ahora toca grabar con el guion de cada clase.</p>}

      <section>
        <h2 className="text-lg font-semibold">Para publicarlo <span className="font-normal text-suave">· {listos} de {pendientes.length} listo</span></h2>
        <ul className="mt-3 divide-y divide-borde rounded-xl border border-borde bg-tarjeta">
          {pendientes.map((p) => (
            <li key={p.id} className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm">
              <span className={p.listo ? "text-electrico" : "text-suave"}>{p.listo ? <Icono n="listo" t={18} /> : <span className="block size-[18px] rounded-full border border-current" />}</span>
              <span className={p.listo ? "text-suave" : ""}>{p.texto}<span className="sr-only">{p.listo ? ": listo" : ": falta"}</span></span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Portada y difusión</h2>
        <Tarjeta className="p-5"><Vidriera curso={curso.id} slug={curso.slug} portada={curso.portada_url} respaldo={curso.rubros?.imagen_url ?? null} /></Tarjeta>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Tus clases</h2>
          <Link href="/guia-docente#grabar" className="inline-flex min-h-11 items-center text-sm underline">Cómo grabar con el celular</Link>
        </div>
        <details className="rounded-xl border border-borde bg-tarjeta px-5 py-2 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium">Qué no puede faltar en tus videos</summary>
          <ul className="list-disc space-y-1 pb-3 pl-5 text-suave">{consejosDe(curso.rubros?.slug).map((c) => <li key={c}>{c}</li>)}</ul>
        </details>
        {!modulos.length && <Vacio titulo="Este curso todavía no tiene clases" accion={<BotonLink href={`/panel/cursos/${curso.id}`}>Sumar una clase</BotonLink>} />}
        {modulos.map((m) => {
          const clase = clases.get(m.id) ?? null;
          return (
            <Tarjeta key={m.id} className="space-y-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="font-semibold">{m.orden}. {m.titulo}</h3>
                <Etiqueta color={m.video_asset_id ? "verde" : "ambar"}>{m.video_asset_id ? "Con video" : "Falta el video"}</Etiqueta>
              </div>
              {clase && <details><summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium underline">Guion para grabar</summary><Guion tomas={guionClase({ ...clase, titulo: m.titulo }, m.orden)} /></details>}
              <EditorMaterial modulo={m.id} titulo={m.titulo} inicial={clase} laminas={(Array.isArray(m.recursos) ? (m.recursos as Recurso[]) : []).filter((r) => r?.tipo === "lamina")} />
              {subidas ? <SubirVideo modulo={m.id} tiene={!!m.video_asset_id} /> : <p className="text-sm text-suave">Por ahora los videos se cargan pegando un enlace desde el editor del curso. Guardá en tu celular los que vayas grabando.</p>}
            </Tarjeta>
          );
        })}
      </section>
    </div>
  );
}

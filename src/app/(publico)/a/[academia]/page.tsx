import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { metadatosPublicos } from "@/lib/seo";
import { GrillaCursos } from "@/componentes/catalogo/TarjetaCurso";
import { ProveedorTema, type Tema } from "@/componentes/tema/ProveedorTema";
import { Vacio } from "@/componentes/ui/basicos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { SELECT_TARJETA, type CursoTarjeta } from "@/lib/tipos";
import { conBase } from "@/lib/rutas";

const cargar = cache(async (slug: string) => {
  const supabase = await crearClienteServidor();
  return (await supabase.from("academias").select("id, nombre, descripcion, logo_url, portada_url, tema, verificada, tipo, academias_rubros(rubros(*))").eq("slug", slug).maybeSingle()).data;
});

export async function generateMetadata({ params }: PageProps<"/a/[academia]">): Promise<Metadata> {
  const { academia: slug } = await params;
  const a = await cargar(slug);
  if (!a) return {};
  return metadatosPublicos({ titulo: a.nombre, descripcion: a.descripcion || `Cursos y clases en vivo de ${a.nombre} en PulsoLook.`, ruta: `/a/${slug}`, imagen: a.portada_url });
}

export default async function Academia({ params }: PageProps<"/a/[academia]">) {
  const { academia: slug } = await params;
  const supabase = await crearClienteServidor();
  const a = await cargar(slug);
  if (!a) notFound();
  const { data: cursos } = await supabase.from("cursos").select(SELECT_TARJETA).eq("academia_id", a.id).eq("estado", "publicado").order("publicado_en", { ascending: false });
  const tema = (a.tema ?? {}) as Tema;
  const listaRubros = ((a.academias_rubros ?? []) as unknown as { rubros: { nombre: string; imagen_url?: string | null } }[]).map((r) => r.rubros);
  const rubros = listaRubros.map((r) => r.nombre);
  const portada = a.portada_url || listaRubros.find((r) => r.imagen_url)?.imagen_url;
  return (
    <ProveedorTema tema={tema}>
      <section className="relative overflow-hidden bg-primario text-white">
        {portada && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={conBase(portada)} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(11_13_18/0.85),rgb(11_13_18/0.25))]" />
          </>
        )}
        <div className="relative mx-auto flex min-h-72 max-w-6xl items-end gap-5 px-4 py-14 md:min-h-96">
          {a.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={conBase(a.logo_url)} alt="" className="h-20 w-20 rounded-2xl border-4 border-white/80 object-cover" />
          )}
          <div>
            <p className="text-sm opacity-80">{rubros.join(" · ")}</p>
            <h1 className="font-display text-4xl font-semibold">{a.nombre} {a.verificada && <span className="align-middle text-lg" title="Verificada">✓</span>}</h1>
            {a.descripcion && <p className="mt-2 max-w-2xl opacity-90">{a.descripcion}</p>}
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-4 py-10">
        {cursos?.length ? <GrillaCursos cursos={cursos as unknown as CursoTarjeta[]} /> : <Vacio titulo="Esta academia todavía no publicó cursos" />}
      </div>
    </ProveedorTema>
  );
}

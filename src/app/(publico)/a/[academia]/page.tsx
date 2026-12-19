import { notFound } from "next/navigation";
import { GrillaCursos } from "@/componentes/catalogo/TarjetaCurso";
import { ProveedorTema, type Tema } from "@/componentes/tema/ProveedorTema";
import { Vacio } from "@/componentes/ui/basicos";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { SELECT_TARJETA, type CursoTarjeta } from "@/lib/tipos";
import { conBase } from "@/lib/rutas";

export default async function Academia({ params }: PageProps<"/a/[academia]">) {
  const { academia: slug } = await params;
  const supabase = await crearClienteServidor();
  const { data: a } = await supabase
    .from("academias")
    .select("id, nombre, descripcion, logo_url, portada_url, tema, verificada, tipo, academias_rubros(rubros(nombre, slug))")
    .eq("slug", slug)
    .maybeSingle();
  if (!a) notFound();
  const { data: cursos } = await supabase.from("cursos").select(SELECT_TARJETA).eq("academia_id", a.id).eq("estado", "publicado").order("publicado_en", { ascending: false });
  const tema = (a.tema ?? {}) as Tema;
  const rubros = ((a.academias_rubros ?? []) as unknown as { rubros: { nombre: string } }[]).map((r) => r.rubros.nombre);
  return (
    <ProveedorTema tema={tema}>
      <section className="relative overflow-hidden bg-primario text-white">
        {a.portada_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={conBase(a.portada_url)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
        )}
        <div className="relative mx-auto flex max-w-6xl items-end gap-5 px-4 py-16">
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

import Link from "@/componentes/ui/Enlace";
import { moderarCurso } from "@/acciones/admin";
import { Avisos } from "@/componentes/creador/Avisos";
import { Boton, Encabezado, Etiqueta, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

interface Fila { id: string; slug: string; titulo: string; estado: string; destacado: boolean; academias: { slug: string; nombre: string; verificada: boolean }; rubros: { nombre: string } }

function Accion({ id, accion, texto, variante = "secundario" }: { id: string; accion: string; texto: string; variante?: "primario" | "secundario" | "peligro" }) {
  return <form action={moderarCurso}><input type="hidden" name="id" value={id} /><input type="hidden" name="accion" value={accion} /><Boton variante={variante} className="px-3 py-1.5 text-xs">{texto}</Boton></form>;
}

export default async function CursosAdmin({ searchParams }: PageProps<"/admin/cursos">) {
  const sp = await searchParams;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("cursos").select("id, slug, titulo, estado, destacado, academias(slug, nombre, verificada), rubros(nombre)").in("estado", ["en_revision", "publicado"]).order("estado").order("actualizado_en", { ascending: false });
  const cursos = (data ?? []) as unknown as Fila[];
  const revision = cursos.filter((c) => c.estado === "en_revision");
  const publicados = cursos.filter((c) => c.estado === "publicado");
  const fila = (c: Fila, acciones: React.ReactNode) => (
    <Tarjeta key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <p className="font-medium">{c.titulo} {c.destacado && <Etiqueta color="ambar">Destacado</Etiqueta>}</p>
        <p className="text-sm text-suave">{c.academias.nombre} {c.academias.verificada ? "✓" : "(sin verificar)"} · {c.rubros?.nombre} · <Link className="underline" href={`/a/${c.academias.slug}/${c.slug}`}>ver</Link></p>
      </div>
      <div className="flex flex-wrap gap-2">{acciones}</div>
    </Tarjeta>
  );
  return (
    <>
      <Encabezado titulo="Moderación de cursos" subtitulo={`${revision.length} esperando revisión`} />
      <Avisos sp={sp} />
      <h2 className="mb-3 font-semibold">En revisión</h2>
      <div className="space-y-2">
        {revision.length ? revision.map((c) => fila(c, <><Accion id={c.id} accion="aprobar" texto="Aprobar y publicar" variante="primario" /><Accion id={c.id} accion="rechazar" texto="Devolver a borrador" /></>)) : <Vacio titulo="Nada para revisar" />}
      </div>
      <h2 className="mb-3 mt-10 font-semibold">Publicados</h2>
      <div className="space-y-2">
        {publicados.map((c) => fila(c, <>{c.destacado ? <Accion id={c.id} accion="no_destacar" texto="Quitar destacado" /> : <Accion id={c.id} accion="destacar" texto="Destacar" />}<Accion id={c.id} accion="archivar" texto="Archivar" variante="peligro" /></>))}
      </div>
    </>
  );
}

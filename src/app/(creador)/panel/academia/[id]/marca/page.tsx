import { guardarMarca } from "@/acciones/creador";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { contextoConAcademia } from "@/componentes/creador/contexto";
import { EditorColores } from "@/componentes/creador/VistaPreviaTema";
import { AreaTexto, Campo, Encabezado, Input, Tarjeta } from "@/componentes/ui/basicos";

export default async function MarcaAcademia({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { academia } = await contextoConAcademia(id);

  return (
    <div className="max-w-4xl">
      <Encabezado titulo="Marca de tu academia" subtitulo="Colores, logo y portada de tu vitrina y tus cursos." />
      <Avisos sp={sp} />
      {!academia.plan.marca_personalizada && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Los colores propios se muestran a tus alumnos con el plan <strong>Estudio</strong>. Podés guardarlos ahora y se activan al mejorar tu plan.
        </p>
      )}
      <Tarjeta className="p-6">
        <form action={guardarMarca} className="space-y-6">
          <input type="hidden" name="academia_id" value={academia.id} />
          <EditorColores inicial={academia.tema ?? {}} nombre={academia.nombre} />
          <div className="grid gap-4 md:grid-cols-2">
            <Campo etiqueta="URL del logo">
              <Input name="logo_url" type="url" defaultValue={academia.logo_url ?? ""} placeholder="https://…" />
            </Campo>
            <Campo etiqueta="URL de la portada">
              <Input name="portada_url" type="url" defaultValue={academia.portada_url ?? ""} placeholder="https://…" />
            </Campo>
          </div>
          <Campo etiqueta="Descripción">
            <AreaTexto name="descripcion" defaultValue={academia.descripcion ?? ""} maxLength={1000} />
          </Campo>
          <BotonEnvio>Guardar marca</BotonEnvio>
        </form>
      </Tarjeta>
    </div>
  );
}

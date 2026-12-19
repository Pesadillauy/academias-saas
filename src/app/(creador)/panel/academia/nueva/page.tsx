import { crearAcademia } from "@/acciones/creador";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { AreaTexto, Campo, Encabezado, Input, Tarjeta } from "@/componentes/ui/basicos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export default async function NuevaAcademia({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const supabase = await crearClienteServidor();
  const { data: rubros } = await supabase.from("rubros").select("id, nombre").eq("activo", true).order("orden");

  return (
    <div className="max-w-2xl">
      <Encabezado titulo="Creá tu academia" subtitulo="Empezás con el plan Creador Inicial. Podés mejorarlo cuando quieras." />
      <Avisos sp={sp} />
      <Tarjeta className="p-6">
        <form action={crearAcademia} className="space-y-5">
          <Campo etiqueta="Nombre">
            <Input name="nombre" required minLength={2} maxLength={80} placeholder="Ej: Fade Lab Montevideo" />
          </Campo>
          <Campo etiqueta="Dirección (opcional)" ayuda="Se usa en tu vitrina: /a/tu-academia. Si lo dejás vacío se genera a partir del nombre.">
            <Input name="slug" placeholder="fade-lab" pattern="[a-z0-9-]*" />
          </Campo>
          <Campo etiqueta="Descripción">
            <AreaTexto name="descripcion" maxLength={1000} placeholder="¿Qué enseñás y a quién?" />
          </Campo>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Rubros</legend>
            <div className="grid grid-cols-2 gap-2">
              {(rubros ?? []).map((r) => (
                <label key={r.id} className="flex items-center gap-2 rounded-lg border border-borde px-3 py-2 text-sm">
                  <input type="checkbox" name="rubros" value={r.id} /> {r.nombre}
                </label>
              ))}
            </div>
          </fieldset>
          <BotonEnvio textoCargando="Creando…">Crear academia</BotonEnvio>
        </form>
      </Tarjeta>
    </div>
  );
}

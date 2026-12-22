import { guardarRedesAcademia } from "@/acciones/creador";
import { Avisos } from "@/componentes/creador/Avisos";
import { contextoConAcademia } from "@/componentes/creador/contexto";
import { FormularioRedes } from "@/componentes/perfil/FormularioRedes";
import { BotonLink, Encabezado } from "@/componentes/ui/basicos";
import { normalizarLocal } from "@/dominio/ficha-local";
import { normalizarRedes } from "@/dominio/redes";

export default async function RedesAcademia({ params, searchParams }: PageProps<"/panel/academia/[id]/redes">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { academia, supabase } = await contextoConAcademia(id);
  const { data } = await supabase.from("academias").select("local_fisico").eq("id", academia.id).maybeSingle();
  return (
    <div className="max-w-4xl">
      <Encabezado titulo="Redes y local" subtitulo={`Lo que se ve en la vitrina de ${academia.nombre}.`} accion={<BotonLink variante="secundario" href={`/a/${academia.slug}`}>Ver vitrina</BotonLink>} />
      <Avisos sp={sp} />
      {academia.rol !== "propietario" ? <p className="text-suave">Solo quien es propietario de la academia puede cambiar esto.</p>
        : <FormularioRedes key={academia.id} accion={guardarRedesAcademia} academiaId={academia.id} redes={normalizarRedes(academia.redes)} local={normalizarLocal(data?.local_fisico)} />}
    </div>
  );
}

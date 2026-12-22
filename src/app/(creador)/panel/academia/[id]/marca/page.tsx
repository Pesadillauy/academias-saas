import { guardarMarca } from "@/acciones/creador";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { contextoConAcademia } from "@/componentes/creador/contexto";
import { EditorEstilo } from "@/componentes/tema/EditorEstilo";
import { AreaTexto, BotonLink, Campo, Encabezado, Input, Tarjeta } from "@/componentes/ui/basicos";
import { estiloDeRubro, normalizarEstilo, SECCIONES_ACADEMIA, seccionesVisibles } from "@/dominio/estilo";
import { normalizarRedes } from "@/dominio/redes";
import { listarRubros } from "@/lib/catalogo";

export default async function MarcaAcademia({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { academia, supabase } = await contextoConAcademia(id);
  const [rubros, { data: propios }] = await Promise.all([listarRubros(), supabase.from("academias_rubros").select("rubro_id").eq("academia_id", academia.id)]);
  const suyos = rubros.filter((r) => propios?.some((p) => p.rubro_id === r.id));
  const guardado = normalizarEstilo(academia.tema);
  const estilo = guardado.primario ? guardado : suyos[0] ? estiloDeRubro(suyos[0]) : {};
  const redes = normalizarRedes(academia.redes);

  return (
    <div className="max-w-5xl">
      <Encabezado titulo="El estilo de tu academia" subtitulo="Tu logo, tus colores y lo que mostrás en tu vitrina. También se aplica a tus cursos." accion={<BotonLink variante="secundario" href={`/a/${academia.slug}`}>Ver vitrina</BotonLink>} />
      <Avisos sp={sp} />
      {academia.rol !== "propietario" ? <p className="text-suave">Solo quien es propietario de la academia puede cambiar su estilo.</p> : (
        <Tarjeta className="p-4 sm:p-6">
          <form action={guardarMarca} className="space-y-8">
            <input type="hidden" name="academia_id" value={academia.id} />
            <EditorEstilo
              key={academia.id + (academia.logo_url ?? "") + (academia.portada_url ?? "")}
              inicial={estilo}
              puntos={rubros.map((r) => ({ slug: r.slug, nombre: r.nombre, estilo: estiloDeRubro(r) }))}
              secciones={SECCIONES_ACADEMIA}
              visibles={seccionesVisibles(estilo, SECCIONES_ACADEMIA)}
              nombre={academia.nombre}
              detalle={suyos.map((r) => r.nombre).join(" · ")}
              logo={academia.logo_url}
              portada={academia.portada_url || suyos.find((r) => r.imagen_url)?.imagen_url}
              conFotos
            />
            <Campo etiqueta="Presentación">
              <AreaTexto name="descripcion" defaultValue={academia.descripcion ?? ""} maxLength={1000} />
            </Campo>
            <fieldset>
              <legend className="mb-3 text-sm font-medium">Contacto <span className="font-normal text-suave">(público, solo si lo completás)</span></legend>
              <div className="grid gap-4 md:grid-cols-3">
                <Campo etiqueta="WhatsApp"><Input name="whatsapp" type="tel" defaultValue={redes.whatsapp ? "+" + redes.whatsapp : ""} placeholder="+598 99 123 456" /></Campo>
                <Campo etiqueta="Instagram"><Input name="instagram" defaultValue={redes.instagram ? "@" + redes.instagram : ""} placeholder="@tuacademia" /></Campo>
                <Campo etiqueta="Sitio web"><Input name="sitio" type="url" defaultValue={redes.sitio ?? ""} placeholder="https://" /></Campo>
              </div>
            </fieldset>
            <BotonEnvio>Guardar estilo</BotonEnvio>
          </form>
        </Tarjeta>
      )}
    </div>
  );
}

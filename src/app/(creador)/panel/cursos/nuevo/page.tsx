import { monedaLocal } from "@/lib/precios";
import { crearCurso } from "@/acciones/creador";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";
import { CamposCurso, SELECT_RUBROS, type RubroConCategorias } from "@/componentes/creador/FormularioCurso";
import { Encabezado, Tarjeta } from "@/componentes/ui/basicos";

export default async function NuevoCurso({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const local=await monedaLocal();
  const { supabase, academia } = await contextoConAcademia(primerValor(sp.academia));
  const { data: rubros } = await supabase.from("rubros").select(SELECT_RUBROS).eq("activo", true).order("orden");

  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Nuevo curso" subtitulo={`En ${academia.nombre}. Se guarda como borrador.`} />
      <Avisos sp={sp} />
      <Tarjeta className="p-6">
        <form action={crearCurso} className="space-y-6">
          <input type="hidden" name="academia_id" value={academia.id} />
          <CamposCurso v={{moneda:["UYU","MXN","ARS"].includes(local)?local:"USD",desbloqueo_secuencial:false}} rubros={(rubros ?? []) as RubroConCategorias[]} />
          <BotonEnvio textoCargando="Creando…">Crear curso</BotonEnvio>
        </form>
      </Tarjeta>
    </div>
  );
}

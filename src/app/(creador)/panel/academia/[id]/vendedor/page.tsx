import { guardarVendedor } from "@/acciones/creador";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { contextoConAcademia } from "@/componentes/creador/contexto";
import { Campo, Encabezado, Input, Tarjeta } from "@/componentes/ui/basicos";
import type { DatosVendedor } from "@/dominio/vendedor";

export default async function VendedorAcademia({ params, searchParams }: PageProps<"/panel/academia/[id]/vendedor">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { academia, supabase } = await contextoConAcademia(id);
  const { data } = await supabase.from("academias").select("datos_vendedor").eq("id", academia.id).maybeSingle();
  const v = (data?.datos_vendedor ?? {}) as Partial<DatosVendedor>;
  return (
    <div className="max-w-2xl">
      <Encabezado titulo="Datos de quien vende" subtitulo="En Uruguay, quien compra por internet tiene que saber a quién le compra. Se muestran en tus cursos y mentorías, antes de pagar." />
      <Avisos sp={sp} />
      {academia.rol !== "propietario" ? <p className="text-suave">Solo quien es propietario de la academia puede cambiar esto.</p> : (
        <Tarjeta className="p-4 sm:p-6">
          <form action={guardarVendedor} className="space-y-5">
            <input type="hidden" name="academia_id" value={academia.id} />
            <Campo etiqueta="Tu nombre completo o razón social"><Input name="razon" required minLength={2} maxLength={120} defaultValue={v.razon ?? ""} /></Campo>
            <Campo etiqueta="RUT" ayuda="Si estás en otro país, tu identificación fiscal (CUIT, CPF u otra)."><Input name="identificacion" required minLength={4} maxLength={40} defaultValue={v.identificacion ?? ""} /></Campo>
            <Campo etiqueta="Domicilio" ayuda="Calle, número y ciudad. Una casilla de correo no alcanza. Lo puede ver cualquiera: si trabajás en tu casa y no querés mostrarla, usá el domicilio de tu empresa."><Input name="domicilio" required minLength={5} maxLength={200} defaultValue={v.domicilio ?? ""} /></Campo>
            <Campo etiqueta="Correo para tus alumnos"><Input name="correo" type="email" required maxLength={200} defaultValue={v.correo ?? ""} /></Campo>
            <BotonEnvio>Guardar</BotonEnvio>
          </form>
        </Tarjeta>
      )}
    </div>
  );
}

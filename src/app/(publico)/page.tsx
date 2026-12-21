import { InicioAcademia } from "@/componentes/landing/InicioAcademia";
import { supabaseConfigurado } from "@/lib/env";
import { BloqueCreadores } from "@/componentes/landing/BloqueCreadores";
import { ComoFunciona } from "@/componentes/landing/ComoFunciona";
import { ExploradorRubros } from "@/componentes/landing/ExploradorRubros";
import { Footer } from "@/componentes/landing/Footer";
import { Hero } from "@/componentes/landing/Hero";
import { ProveedorMoneda } from "@/componentes/landing/Moneda";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { ComunidadInicio } from "@/componentes/landing/ComunidadInicio";
import { Navbar } from "@/componentes/landing/Navbar";
import { Planes } from "@/componentes/landing/Planes";
import { PorDentro } from "@/componentes/landing/PorDentro";
import { cargarDatosLanding } from "@/componentes/landing/datos";

export default async function Inicio() {
  const db = supabaseConfigurado ? await crearClienteServidor() : null;
  const [datos, { data: { user } }] = await Promise.all([cargarDatosLanding(), db ? db.auth.getUser() : { data: { user: null } }]);
  return (
    <InicioAcademia sesion={!!user}>
    <ProveedorMoneda>
      <div className="bg-fondo">
        <Navbar sesion={!!user} />
        <Hero rubros={datos.rubros} />
        <ComunidadInicio sesion={!!user} />
        <ExploradorRubros datos={datos} />
        <ComoFunciona />
        <PorDentro />
        <Planes />
        <BloqueCreadores />
      </div>
      <Footer />
    </ProveedorMoneda>
    </InicioAcademia>
  );
}

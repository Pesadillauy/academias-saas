import { BloqueCreadores } from "@/componentes/landing/BloqueCreadores";
import { ComoFunciona } from "@/componentes/landing/ComoFunciona";
import { ExploradorRubros } from "@/componentes/landing/ExploradorRubros";
import { Footer } from "@/componentes/landing/Footer";
import { Hero } from "@/componentes/landing/Hero";
import { ProveedorMoneda } from "@/componentes/landing/Moneda";
import { Navbar } from "@/componentes/landing/Navbar";
import { Planes } from "@/componentes/landing/Planes";
import { PorDentro } from "@/componentes/landing/PorDentro";
import { cargarDatosLanding } from "@/componentes/landing/datos";

export default async function Inicio() {
  const datos = await cargarDatosLanding();
  return (
    <ProveedorMoneda>
      <div className="bg-fondo">
        <Navbar />
        <Hero rubros={datos.rubros} />
        <ExploradorRubros datos={datos} />
        <ComoFunciona />
        <PorDentro />
        <Planes />
        <BloqueCreadores />
      </div>
      <Footer />
    </ProveedorMoneda>
  );
}

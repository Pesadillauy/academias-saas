import { TarjetasGuia } from "@/componentes/guias/TarjetasGuia";
import { GUIAS } from "@/contenido/guias";
import { listarRubros } from "@/lib/catalogo";
import { metadatosPublicos } from "@/lib/seo";
import "./guias.css";

export const metadata = metadatosPublicos({ titulo: "Guías del oficio", descripcion: "Técnica, higiene, color y trabajo con clientes, explicado paso a paso para quienes aprenden y enseñan belleza y barbería.", ruta: "/guias" });

export default async function Guias() {
  const rubros = await listarRubros();
  const grupos = [
    ...rubros.map((r) => ({ titulo: r.nombre, guias: GUIAS.filter((g) => g.rubro === r.slug) })),
    { titulo: "Para trabajar mejor", guias: GUIAS.filter((g) => g.rubro === null) },
  ].filter((g) => g.guias.length);
  return (
    <div className="guias">
      <h1>Guías del oficio</h1>
      <p>Técnica, higiene y trabajo con clientes, explicado paso a paso. Se leen gratis y sin crear cuenta.</p>
      {grupos.map((g) => <section key={g.titulo}><h2>{g.titulo}</h2><TarjetasGuia guias={g.guias} /></section>)}
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { Muestra } from "@/componentes/landing/InicioAcademia";
import { usuarioActual } from "@/lib/supabase/servidor";

export default async function MuroPublico({ searchParams }: PageProps<"/muro">) {
  if (await usuarioActual()) redirect("/comunidad");
  const { rubro } = await searchParams;
  return (
    <div className="vista ancha">
      <h1>Comunidad</h1>
      <p>Mostrá lo que hacés, pedí consejos y seguí a colegas de tu rubro.</p>
      <div className="acciones"><Link href="/registro?siguiente=/comunidad" className="primary-link">Crear cuenta gratis</Link><Link href="/ingresar?siguiente=/comunidad">Ya tengo cuenta</Link></div>
      <Muestra ruta="/muro" rubro={typeof rubro === "string" ? rubro : undefined} />
    </div>
  );
}

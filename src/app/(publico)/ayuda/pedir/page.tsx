import Link from "@/componentes/ui/Enlace";
import { FormularioAyuda } from "@/componentes/cuidado/FormularioAyuda";
import { esTema } from "@/dominio/cuidado";
import { comprasPagas } from "@/lib/compras-pagas";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Escribinos" };

export default async function Pedir({ searchParams }: PageProps<"/ayuda/pedir">) {
  const sp = await searchParams;
  const tema = esTema(sp.tema) ? sp.tema : "";
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  const compras = user ? await comprasPagas(db, user.id) : [];
  const ingresar = "/ingresar?siguiente=" + encodeURIComponent("/ayuda/pedir" + (tema ? "?tema=" + tema : ""));
  return (
    <section className="vista centro-ayuda">
      <Link className="text-sm text-suave" href="/ayuda">‹ Ayuda</Link>
      <h1 className="mt-4">{tema === "devolucion" ? "Pedir una devolución" : "Escribinos"}</h1>
      {!user && tema === "devolucion" ? <><p>Ingresá a tu cuenta para que veamos la compra. Si te arrepentiste y no podés entrar, usá el <Link className="underline" href="/arrepentimiento">Botón de arrepentimiento</Link>.</p><Link className="primary-link inline-flex items-center" href={ingresar}>Ingresar</Link></> : <>
        {!user && <p>Si tenés cuenta, <Link className="underline" href={ingresar}>ingresá</Link> y seguí la respuesta desde la página.</p>}
        <FormularioAyuda key={tema} tema={tema} enlace={typeof sp.enlace === "string" ? sp.enlace.slice(0, 500) : ""} conCuenta={!!user} compras={compras} />
      </>}
    </section>
  );
}

import Link from "next/link";
import { FormularioAyuda } from "@/componentes/cuidado/FormularioAyuda";
import { esTema } from "@/dominio/cuidado";
import { formatearMonto } from "@/dominio/dinero";
import { fechaCorta } from "@/dominio/fecha";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Escribinos" };
type Orden = { id: string; tipo: string; moneda: string; monto_centavos: number; creado_en: string; cursos: { titulo: string } | null };

export default async function Pedir({ searchParams }: PageProps<"/ayuda/pedir">) {
  const sp = await searchParams;
  const tema = esTema(sp.tema) ? sp.tema : "";
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  const { data: ordenes } = user ? await db.from("ordenes").select("id, tipo, moneda, monto_centavos, creado_en, cursos(titulo)").eq("comprador_id", user.id).eq("estado", "pagada").order("creado_en", { ascending: false }).limit(50).returns<Orden[]>() : { data: [] };
  const compras = (ordenes ?? []).map((o) => ({ id: o.id, nombre: `${o.cursos?.titulo ?? (o.tipo === "promocion" ? "Publicidad" : "Suscripción")} · ${formatearMonto({ centavos: o.monto_centavos, moneda: o.moneda })} · ${fechaCorta(o.creado_en)}` }));
  const ingresar = "/ingresar?siguiente=" + encodeURIComponent("/ayuda/pedir" + (tema ? "?tema=" + tema : ""));
  return (
    <section className="vista centro-ayuda">
      <Link className="text-sm text-suave" href="/ayuda">‹ Ayuda</Link>
      <h1 className="mt-4">{tema === "devolucion" ? "Pedir una devolución" : "Escribinos"}</h1>
      {!user && tema === "devolucion" ? <><p>Ingresá a tu cuenta para que veamos la compra.</p><Link className="primary-link inline-flex items-center" href={ingresar}>Ingresar</Link></> : <>
        {!user && <p>Si tenés cuenta, <Link className="underline" href={ingresar}>ingresá</Link> y seguí la respuesta desde la página.</p>}
        <FormularioAyuda key={tema} tema={tema} enlace={typeof sp.enlace === "string" ? sp.enlace.slice(0, 500) : ""} conCuenta={!!user} compras={compras} />
      </>}
    </section>
  );
}

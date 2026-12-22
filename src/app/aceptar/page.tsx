import { redirect } from "next/navigation";
import { salir } from "@/acciones/auth";
import { FormularioAceptar } from "@/componentes/cuidado/FormularioAceptar";
import { faltaAceptar } from "@/lib/aceptacion";
import { destinoSeguro } from "@/lib/destino";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Antes de empezar", robots: { index: false } };

export default async function Aceptar({ searchParams }: PageProps<"/aceptar">) {
  const siguiente = destinoSeguro((await searchParams).siguiente || "/");
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=/aceptar");
  if (!(await faltaAceptar(db, user.id))) redirect(siguiente);
  const { data: mayor } = await db.rpc("soy_mayor");
  return (
    <section className="vista centro-ayuda">
      <h1>Antes de empezar</h1>
      <FormularioAceptar siguiente={siguiente} mayor={mayor as boolean | null} hoy={new Date().toLocaleDateString("en-CA", { timeZone: "America/Montevideo" })} />
      <form action={salir} className="mt-4"><button className="min-h-11 text-sm text-suave underline underline-offset-4">Ahora no, cerrar sesión</button></form>
    </section>
  );
}

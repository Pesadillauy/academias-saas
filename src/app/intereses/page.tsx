import { redirect } from "next/navigation";
import { guardarIntereses } from "@/acciones/gustos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Icono } from "@/componentes/ui/Icono";
import { listarRubros } from "@/lib/catalogo";
import { destinoSeguro } from "@/lib/destino";
import { faltaElegir, misGustos } from "@/lib/gustos";
import { conBase } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Tus intereses", robots: { index: false } };

export default async function Intereses({ searchParams }: PageProps<"/intereses">) {
  const sp = await searchParams;
  const siguiente = destinoSeguro(sp.siguiente || "/");
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=/intereses");
  const [rubros, primera, { data: elegidos }] = await Promise.all([
    listarRubros(), faltaElegir(db, user.id), db.from("gustos").select("rubros(slug)").eq("elegido", true),
  ]);
  // La primera vez viene marcado lo que ya estuvo mirando.
  const marcados = primera ? await misGustos() : ((elegidos ?? []) as unknown as { rubros: { slug: string } | null }[]).map((g) => g.rubros?.slug);
  return (
    <section className="vista intereses">
      <h1>¿Qué te interesa?</h1>
      <p>Elegí uno o más. Vas a ver primero trabajos, historias y cursos de eso, y cada tanto algo distinto. Con el buscador encontrás todo.</p>
      {sp.error && <p role="alert">No pudimos guardar tus intereses. Probá de nuevo.</p>}
      <form action={guardarIntereses}>
        <input type="hidden" name="siguiente" value={siguiente} />
        <fieldset>
          <legend className="sr-only">Rubros</legend>
          {rubros.map((r) => (
            <label key={r.slug} style={r.imagen_url ? { backgroundImage: `linear-gradient(transparent 40%,#0b0c0ee0),url(${JSON.stringify(conBase(r.imagen_url))})` } : undefined}>
              <input type="checkbox" name="rubro" value={r.slug} defaultChecked={marcados.includes(r.slug)} />
              <i aria-hidden><Icono n="listo" t={16} /></i>
              <span>{r.nombre}</span>
            </label>
          ))}
        </fieldset>
        <div className="intereses-pie">
          <BotonEnvio textoCargando="Guardando…">{primera ? "Listo" : "Guardar"}</BotonEnvio>
          {primera && <button name="op" value="saltar">Ahora no</button>}
        </div>
      </form>
      <small>También aprendemos de lo que mirás, guardás, comentás, seguís y comprás. Tus intereses son privados: no los ve nadie más en PulsoLook.</small>
    </section>
  );
}

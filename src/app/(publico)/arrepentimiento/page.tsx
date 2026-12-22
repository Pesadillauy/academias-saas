import Link from "@/componentes/ui/Enlace";
import { FormularioArrepentimiento } from "@/componentes/cuidado/FormularioArrepentimiento";
import { DIAS_ARREPENTIMIENTO } from "@/dominio/cuidado";
import { comprasPagas } from "@/lib/compras-pagas";
import { metadatosPublicos } from "@/lib/seo";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = metadatosPublicos({ titulo: "Botón de arrepentimiento", descripcion: "Cancelá una compra dentro de los 10 días corridos y recuperá tu dinero.", ruta: "/arrepentimiento" });

export default async function Arrepentimiento() {
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  // La publicidad la compra un negocio: no es una compra de consumo.
  const compras = user ? (await comprasPagas(db, user.id)).filter((c) => c.tipo !== "promocion") : [];
  return (
    <section className="vista centro-ayuda">
      <h1>Botón de arrepentimiento</h1>
      <p className="mt-3 leading-relaxed">Si te arrepentiste de una compra, tenés {DIAS_ARREPENTIMIENTO} días corridos para cancelarla y no hace falta que des un motivo. Se cuentan desde la compra o, si el curso empieza después, desde que empieza. El dinero vuelve por el mismo medio con el que pagaste. Si ya usaste una parte del servicio, esa parte se puede descontar.</p>
      {!user && <p className="mt-3">Si tenés cuenta, <Link className="underline underline-offset-4" href="/ingresar?siguiente=/arrepentimiento">ingresá</Link> y elegí la compra de la lista. Si no podés entrar, completá esto:</p>}
      {user && !compras.length ? <p className="mt-5 font-semibold">No encontramos compras pagadas en esta cuenta. Si pagaste con otra, ingresá con esa.</p>
        : <FormularioArrepentimiento conCuenta={!!user} compras={compras.map(({ id, nombre }) => ({ id, nombre }))} />}
      <h2>Otros casos</h2>
      <p className="mt-3 leading-relaxed">Si pasó el plazo o hubo un problema con la compra, <Link className="underline underline-offset-4" href="/ayuda/pedir?tema=devolucion">pedí una devolución</Link>. Todas las reglas están en la <Link className="underline underline-offset-4" href="/legales/reembolsos">Política de reembolsos</Link>.</p>
      <p className="mt-3 leading-relaxed">Si pagaste en la Tienda, cancelala desde <Link className="underline underline-offset-4" href="/compras">Mis compras</Link>: tenés {DIAS_ARREPENTIMIENTO} días corridos desde que recibís el producto. Si la venta se cerró directamente con el vendedor, avisale a él dentro del mismo plazo. Si no te responde, <Link className="underline underline-offset-4" href="/ayuda/pedir?tema=otro">escribinos</Link>.</p>
    </section>
  );
}

import Link from "@/componentes/ui/Enlace";
import { notFound, redirect } from "next/navigation";
import { Comprar } from "@/componentes/tienda/Comprar";
import { cobrosDePrueba } from "@/lib/env";
import { usuarioActual } from "@/lib/supabase/servidor";
import { obtenerVendedor, tiendasConPago } from "@/lib/tienda";
import "@/componentes/tienda/tienda.css";

export const metadata = { title: "Terminar tu compra", robots: { index: false } };

export default async function PaginaComprar({ params }: PageProps<"/tienda/comprar/[slug]">) {
  const { slug } = await params, [v, user] = await Promise.all([obtenerVendedor(slug), usuarioActual()]);
  if (!v) notFound();
  if (!user) redirect(`/ingresar?siguiente=/tienda/comprar/${slug}`);
  const tienda = (await tiendasConPago([v.id])).get(v.id);
  if (!tienda) redirect("/tienda/carrito");
  return (
    <div className="vista ancha tienda">
      <Link className="volver" href="/tienda/carrito">Volver al carrito</Link>
      <h1>Terminar tu compra</h1>
      <Comprar slug={slug} nombre={v.nombre} tienda={tienda} prueba={cobrosDePrueba} />
    </div>
  );
}

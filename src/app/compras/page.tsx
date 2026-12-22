import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { Avisos } from "@/componentes/creador/Avisos";
import { FilaPedido } from "@/componentes/tienda/Pedido";
import { vencido } from "@/dominio/pedidos";
import { listarPedidos } from "@/lib/pedidos";
import { usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Mis compras", robots: { index: false } };

export default async function MisCompras({ searchParams }: PageProps<"/compras">) {
  const [sp, user] = await Promise.all([searchParams, usuarioActual()]);
  if (!user) redirect("/ingresar?siguiente=/compras");
  const todos = await listarPedidos({ comprador: user.id }), pedidos = todos?.filter((p) => !vencido(p));
  return (
    <div className="vista tienda">
      <Link className="volver" href="/perfil">Mi perfil</Link>
      <h1>Mis compras</h1>
      <Avisos sp={sp} />
      {!pedidos ? <p role="alert">No pudimos cargar tus compras. Volvé a intentarlo en unos minutos.</p>
        : pedidos.length ? <div className="compras">{pedidos.map((p) => <FilaPedido key={p.id} p={p} href={`/compras/${p.id}`} de={p.vendedores.nombre} />)}</div>
        : <div className="feed-aviso"><h2>Todavía no compraste nada</h2><p>Acá vas a seguir lo que compres en la tienda y, si hace falta, pedir la devolución.</p><Link className="primary-link" href="/tienda">Ir a la tienda</Link></div>}
    </div>
  );
}

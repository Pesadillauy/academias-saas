import Link from "next/link";
import { Carrito } from "@/componentes/tienda/Carrito";

export const metadata = { title: "Tu carrito", robots: { index: false } };

export default function PaginaCarrito() {
  return (
    <div className="vista ancha tienda">
      <Link className="volver" href="/tienda">Seguir mirando</Link>
      <h1>Tu carrito</h1>
      <Carrito />
    </div>
  );
}

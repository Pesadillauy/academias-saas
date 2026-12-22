import { NavSeccion } from "@/componentes/comun/NavSeccion";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const enlaces = [
  { href: "/vender", texto: "Resumen" },
  { href: "/vender/productos", texto: "Productos" },
  { href: "/vender/ventas", texto: "Ventas" },
  { href: "/vender/datos", texto: "Datos de tu tienda" },
  { href: "/vender/cobros", texto: "Cobros y entregas" },
];

/** Sin tienda creada, /vender es una página pública que cuenta cómo funciona. */
export default async function LayoutVender({ children }: LayoutProps<"/vender">) {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  const { data } = user ? await db.from("vendedores").select("id").eq("perfil_id", user.id).maybeSingle() : { data: null };
  if (!data) return children;
  return (
    <div className="mx-auto grid w-full min-w-0 max-w-7xl gap-6 px-4 py-6 md:grid-cols-[200px_minmax(0,1fr)] md:gap-8 md:py-8">
      <NavSeccion titulo="Tu tienda" enlaces={enlaces} />
      <section className="min-w-0">{children}</section>
    </div>
  );
}

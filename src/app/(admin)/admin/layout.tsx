import { redirect } from "next/navigation";
import { NavSeccion } from "@/componentes/comun/NavSeccion";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { pendientesAdmin } from "@/servicios/pendientes";

export default async function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/ingresar?siguiente=/admin");
  const { data: p } = await supabase.from("perfiles").select("rol").eq("id", auth.user.id).single();
  if (p?.rol !== "admin") redirect("/");
  const pendientes = await pendientesAdmin(supabase);
  const cuantos = (href: string) => pendientes.filter((x) => x.href.split("#")[0] === href).reduce((n, x) => n + x.cantidad, 0);
  return (
    <div className="mx-auto grid w-full min-w-0 max-w-7xl gap-6 px-4 py-6 md:grid-cols-[200px_minmax(0,1fr)] md:gap-8 md:py-8">
<<<<<<< HEAD
      <NavSeccion titulo="Administración" enlaces={[["/admin", "Resumen"], ["/admin/cursos", "Cursos"], ["/admin/academias", "Academias"], ["/admin/publicidad", "Publicidad"], ["/admin/contenido", "Contenido"], ["/admin/liquidaciones", "Retiros"], ["/admin/mentorias", "Mentorías"]].map(([href, texto]) => ({ href, texto, cantidad: cuantos(href) }))} />
=======
      <NavSeccion titulo="Administración" enlaces={[["/admin", "Resumen"], ["/admin/cursos", "Cursos"], ["/admin/academias", "Academias"], ["/admin/publicidad", "Publicidad"], ["/admin/contenido", "Contenido"], ["/admin/invitaciones", "Invitaciones"], ["/admin/liquidaciones", "Retiros"]].map(([href, texto]) => ({ href, texto, cantidad: cuantos(href) }))} />
>>>>>>> origin/main
      <div className="min-w-0">{children}</div>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const MENU = [["/admin", "Métricas"], ["/admin/cursos", "Cursos"], ["/admin/academias", "Academias"], ["/admin/publicidad", "Publicidad"], ["/admin/liquidaciones", "Retiros"]] as const;

export default async function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/ingresar?siguiente=/admin");
  const { data: p } = await supabase.from("perfiles").select("rol").eq("id", auth.user.id).single();
  if (p?.rol !== "admin") redirect("/");
  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 md:grid-cols-[200px_1fr]">
      <nav className="space-y-1">
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-red-700">Administración</p>
        {MENU.map(([href, t]) => <Link key={href} href={href} className="block rounded-lg px-3 py-2 text-sm hover:bg-stone-100">{t}</Link>)}
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

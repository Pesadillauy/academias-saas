import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { usuarioActual } from "@/lib/supabase/servidor";

const enlaces = [
  { href: "/panel", texto: "Resumen" },
  { href: "/panel/cursos", texto: "Cursos" },
  { href: "/panel/entregas", texto: "Entregas" },
  { href: "/panel/vivos", texto: "Vivos" },
  { href: "/panel/publicidad", texto: "Publicidad" },
  { href: "/panel/ingresos", texto: "Billetera" },
  { href: "/panel/academia/marca", texto: "Marca" },
];

export default async function LayoutPanel({ children }: { children: ReactNode }) {
  const usuario = await usuarioActual();
  if (!usuario) redirect("/ingresar?siguiente=/panel");
  return (
    <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 min-w-0 w-full md:grid-cols-[200px_minmax(0,1fr)]">
      <aside className="min-w-0 md:sticky md:top-20 md:self-start">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-widest text-suave">Panel de creador</p>
        <nav className="flex gap-1 overflow-x-auto md:flex-col">
          {enlaces.map((e) => (
            <Link key={e.href} href={e.href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm hover:bg-stone-100">
              {e.texto}
            </Link>
          ))}
        </nav>
      </aside>
      <section className="min-w-0">{children}</section>
    </div>
  );
}

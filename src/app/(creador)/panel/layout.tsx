import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { NavSeccion } from "@/componentes/comun/NavSeccion";
import { usuarioActual } from "@/lib/supabase/servidor";

const enlaces = [
  { href: "/panel", texto: "Resumen" },
  { href: "/panel/cursos", texto: "Cursos" },
  { href: "/panel/entregas", texto: "Entregas" },
  { href: "/panel/vivos", texto: "Vivos" },
  { href: "/oportunidades/mias", texto: "Modelos y trabajo" },
  { href: "/panel/mentorias", texto: "Mentorías" },
  { href: "/agenda", texto: "Turnos" },
  { href: "/panel/enlace", texto: "Tu enlace" },
  { href: "/panel/publicidad", texto: "Publicidad" },
  { href: "/panel/ingresos", texto: "Billetera" },
  { href: "/guia-docente", texto: "Guía para enseñar" },
  { href: "/panel/academia/marca", texto: "Marca" },
  { href: "/panel/academia/redes", texto: "Redes y local" },
  { href: "/panel/academia/vendedor", texto: "Datos de quien vende" },
];

export default async function LayoutPanel({ children }: { children: ReactNode }) {
  const usuario = await usuarioActual();
  if (!usuario) redirect("/ingresar?siguiente=/panel");
  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 min-w-0 w-full md:grid-cols-[200px_minmax(0,1fr)]">
      <NavSeccion titulo="Panel de creador" enlaces={enlaces} />
      <section className="min-w-0">{children}</section>
    </div>
  );
}

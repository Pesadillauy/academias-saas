"use client";
import Link from "@/componentes/ui/Enlace";
import { usePathname } from "next/navigation";

/** Menú lateral del panel docente y de administración; en el celular se desliza. */
export function NavSeccion({ titulo, enlaces }: { titulo: string; enlaces: { href: string; texto: string; cantidad?: number }[] }) {
  const path = usePathname();
  const activo = enlaces.filter((e) => path === e.href || path.startsWith(e.href + "/")).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <aside className="seccion">
      <p>{titulo}</p>
      <nav aria-label={titulo}>{enlaces.map((e) => <Link key={e.href} href={e.href} aria-current={e.href === activo ? "page" : undefined}>{e.texto}{!!e.cantidad && <b>{e.cantidad}</b>}</Link>)}</nav>
    </aside>
  );
}

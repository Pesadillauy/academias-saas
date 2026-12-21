import Link from "next/link";
import { salir } from "@/acciones/auth";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function Cabecera() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getUser();
  let perfil: { nombre: string; puntos_reputacion: number; rol: string } | null = null;
  if (data.user) {
    const r = await supabase.from("perfiles").select("nombre, puntos_reputacion, rol").eq("id", data.user.id).single();
    perfil = r.data;
  }
  return (
    <header className="sticky top-0 z-30 border-b border-borde bg-fondo/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
        <Link href="/" className="font-display text-lg font-semibold tracking-tight">Academias</Link>
        <nav className="hidden gap-5 text-sm text-suave sm:flex">
          <Link href="/explorar" className="hover:text-texto">Explorar</Link>
          <Link href="/planes" className="hover:text-texto">Planes</Link>
          {perfil && <Link href="/mi-aprendizaje" className="hover:text-texto">Mi aprendizaje</Link>}
          {perfil && <Link href="/panel" className="hover:text-texto">Enseñar</Link>}
          {perfil?.rol === "admin" && <Link href="/admin" className="text-red-700 hover:text-red-900">Admin</Link>}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {perfil ? (
            <>
              <span className="hidden rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800 sm:inline" title="Puntos de reputación">
                ★ {perfil.puntos_reputacion}
              </span>
              <span className="hidden text-suave md:inline">{perfil.nombre}</span>
              <Link href="/comunidad" className="font-medium text-primario">Comunidad</Link>
              <form action={salir}><button className="text-suave hover:text-texto">Salir</button></form>
            </>
          ) : (
            <>
              <Link href="/ingresar" className="text-suave hover:text-texto">Ingresar</Link>
              <Link href="/registro" className="rounded-lg bg-primario px-3 py-1.5 font-medium text-white">Crear cuenta</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

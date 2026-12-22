import { Suspense } from "react";
import Link from "next/link";
import { usuarioActual } from "@/lib/supabase/servidor";
import { Clases, Oficios, Sugerencias, Practicas, Muestra } from "@/componentes/landing/InicioAcademia";
import { Presentacion } from "@/componentes/marca/Presentacion";
import { Muro } from "@/componentes/comun/Muro";

export default async function Inicio() {
  const user=await usuarioActual();
  return <div className="portada">
    <Oficios/>
    <div className="centro">
      {!user&&<Presentacion/>}
      <Suspense fallback={<div className="retomar" aria-busy="true"/>}><Clases uid={user?.id}/></Suspense>
      <div className="linea"><h1>Tu <em>comunidad</em></h1><Link href="/taller">Taller de prueba</Link></div>
      <Practicas cuenta={user?.id}/>
      {user?<Suspense fallback={<p>Buscando trabajos…</p>}><Muro sp={{}} compacto/></Suspense>:<Muestra/>}
    </div>
    <Suspense fallback={null}><Sugerencias/></Suspense>
  </div>
}

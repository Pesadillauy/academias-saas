import { Suspense } from "react";
import Link from "next/link";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { usuarioActual } from "@/lib/supabase/servidor";
import { Clases, Oficios, Sugerencias, Practicas, Muestra } from "@/componentes/landing/InicioAcademia";
import { Presentacion } from "@/componentes/marca/Presentacion";
import { Muro } from "@/componentes/comun/Muro";

export const metadata = { alternates: { canonical: urlSitio("", env.NEXT_PUBLIC_SITIO_URL) } };

export default async function Inicio({ searchParams }: PageProps<"/">) {
  const sp=await searchParams;
  const user=await usuarioActual();
  return <div className="portada">
    <Oficios/>
    <div className="centro">
      {!user&&<Presentacion/>}
      {!user&&env.FOUNDER_PASS==="1"&&<aside className="fp-aviso"><div><strong>¿Enseñás el oficio?</strong><p>Abrí tu academia con 3 meses sin costo fijo.</p></div><Link href="/fundadores">Ver Founder Pass</Link></aside>}
      <Suspense fallback={<div className="retomar" aria-busy="true"/>}><Clases uid={user?.id}/></Suspense>
      <div className="linea"><h1>Tu <em>comunidad</em></h1><Link href="/taller">Taller de prueba</Link></div>
      <Practicas cuenta={user?.id}/>
      {user?<Suspense key={String(sp.rubro)} fallback={<div className="feed-carga" role="status" aria-label="Cargando la comunidad"><i/><i/></div>}><Muro sp={sp} compacto/></Suspense>:<Muestra rubro={typeof sp.rubro==="string"?sp.rubro:undefined}/>}
    </div>
    <Suspense fallback={null}><Sugerencias/></Suspense>
  </div>
}

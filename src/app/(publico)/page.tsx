import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Muro } from "@/componentes/comun/Muro";
import { Bienvenida } from "@/componentes/inicio/Bienvenida";
import { TuDia } from "@/componentes/inicio/TuDia";
import { Sugerencias } from "@/componentes/landing/InicioAcademia";
import { Destacados } from "@/componentes/publicidad/Destacados";
import { Novedades } from "@/componentes/tienda/Novedades";
import { faltaAceptar } from "@/lib/aceptacion";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { jsonLd, organizacion } from "@/lib/seo";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { alternates: { canonical: urlSitio("", env.NEXT_PUBLIC_SITIO_URL) } };

export default async function Inicio({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const user = await usuarioActual();
  if (!user) return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@graph": [organizacion(), { "@type": "WebSite", name: "PulsoLook", url: urlSitio("", env.NEXT_PUBLIC_SITIO_URL), inLanguage: "es" }] }) }} />
      <Bienvenida rubro={typeof sp.rubro === "string" ? sp.rubro : undefined} />
    </>
  );
  if (await faltaAceptar(await crearClienteServidor(), user.id)) redirect("/aceptar");
  return (
    <div className="inicio">
      <Suspense fallback={<div className="dia feed-carga" aria-busy="true"><i /></div>}><TuDia uid={user.id} /></Suspense>
      <Suspense key={`${sp.rubro}-${sp.siguiendo}`} fallback={<div className="muro feed-carga" role="status" aria-label="Cargando la comunidad"><i /><i /></div>}><Muro sp={sp} compacto /></Suspense>
      <div className="promo"><Suspense fallback={null}><Destacados rubro={typeof sp.rubro === "string" ? sp.rubro : undefined} /></Suspense><Suspense fallback={null}><Novedades /></Suspense></div>
      <Suspense fallback={null}><Sugerencias /></Suspense>
    </div>
  );
}

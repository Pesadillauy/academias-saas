import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { porcentajeComision } from "@/dominio/planes/limites";
import { reglasOrigen } from "@/lib/origen";
import { LEGALES, textoComisiones, textoRetiros, VERSION_LEGAL } from "@/contenido/legales";
import { enPortugues } from "@/idiomas/idioma";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { metadatosPublicos } from "@/lib/seo";
import { titularLegal } from "@/lib/contacto";
import { diasRetencion, planesCreador } from "@/lib/planes";

const documento = (slug: string) => (Object.hasOwn(LEGALES, slug) ? LEGALES[slug] : null);

export async function generateMetadata({ params }: PageProps<"/legales/[documento]">): Promise<Metadata> {
  const { documento: slug } = await params;
  const d = documento(slug);
  return d ? metadatosPublicos({ titulo: d.titulo, descripcion: d.resumen, ruta: `/legales/${slug}` }) : {};
}

export default async function Legal({ params }: PageProps<"/legales/[documento]">) {
  const { documento: slug } = await params;
  const doc = documento(slug);
  if (!doc) notFound();
  const [planes, origen] = await Promise.all([planesCreador(), reglasOrigen()]);
  const pct = (bps: number) => porcentajeComision({ comision_bps: bps });
  const t = titularLegal();
  const completo = Boolean(t.nombre && t.identificacion && t.domicilio && t.correo);
  const secciones = doc.secciones({
    titular: t.nombre ? [t.nombre, t.identificacion, t.domicilio && `con domicilio en ${t.domicilio}`].filter(Boolean).join(", ") : "el titular de PulsoLook",
    contacto: t.correo ?? `la página de Ayuda (${urlSitio("/ayuda", env.NEXT_PUBLIC_SITIO_URL)})`,
    comisiones: textoComisiones(planes), porEnlace: pct(origen?.docente_bps ?? 1000), porPublicidad: pct(origen?.publicidad_bps ?? 5000), diasPublicidad: origen?.dias ?? 30, retencion: diasRetencion(planes), retiros: textoRetiros(planes),
  });
  return (
    <article className="mx-auto max-w-[720px] px-5 pb-20 pt-9">
      <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">{doc.titulo}</h1>
      <p className="mt-3 text-lg leading-relaxed text-suave">{doc.resumen}</p>
      <p className="mt-4 text-sm text-suave">Versión del {VERSION_LEGAL()}</p>
      {enPortugues() && <p className="mt-5 rounded-2xl border border-borde bg-tarjeta p-4 text-sm leading-relaxed">Esta traducción es solo para facilitar la lectura: vale la versión en español. El documento está pensado para Uruguay y todavía no fue adaptado ni revisado según las leyes de Brasil.</p>}
      {!completo && <p className="mt-5 rounded-2xl border border-borde bg-tarjeta p-4 text-sm leading-relaxed">Versión preliminar. Los textos ya siguen la ley uruguaya. Falta completar los datos de la empresa titular.</p>}
      {secciones.map((s) => (
        <section key={s.titulo} className="mt-9">
          <h2 className="font-display text-xl font-bold tracking-[-0.02em]">{s.titulo}</h2>
          {s.parrafos?.map((p) => <p key={p} className="mt-3 leading-relaxed text-[#c8cbd0]">{p}</p>)}
          {s.lista && <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-[#c8cbd0]">{s.lista.map((l) => <li key={l}>{l}</li>)}</ul>}
        </section>
      ))}
      <nav aria-label="Otros documentos" className="mt-12 flex flex-wrap gap-x-6 gap-y-2 border-t border-borde pt-6 text-sm">
        {Object.entries(LEGALES).filter(([k]) => k !== slug).map(([k, d]) => <Link key={k} className="inline-flex min-h-11 items-center underline underline-offset-4" href={`/legales/${k}`}>{d.titulo}</Link>)}
      </nav>
    </article>
  );
}

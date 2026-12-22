import Link from "@/componentes/ui/Enlace";
import { Icono } from "@/componentes/ui/Icono";
import { partes, PREGUNTAS, sinEnlaces } from "@/contenido/ayuda";
import { enlaceWhatsapp } from "@/lib/contacto";
import { jsonLd, metadatosPublicos } from "@/lib/seo";

export const metadata = metadatosPublicos({ titulo: "Ayuda", descripcion: "Preguntas frecuentes, devoluciones, denuncias y cómo escribirnos.", ruta: "/ayuda" });

export default function Ayuda() {
  const whatsapp = enlaceWhatsapp("Hola, necesito ayuda con PulsoLook.");
  return (
    <section className="vista centro-ayuda">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: PREGUNTAS.flatMap((g) => g.preguntas).map(({ p, r }) => ({ "@type": "Question", name: p, acceptedAnswer: { "@type": "Answer", text: sinEnlaces(r) } })) }) }} />
      <h1>¿En qué te ayudamos?</h1>
      <nav className="ayuda-accesos" aria-label="Accesos">
        <Link href="/ayuda/pedir"><strong>Escribinos</strong>Contanos qué pasó y te respondemos.</Link>
        <Link href="/arrepentimiento"><strong>Botón de arrepentimiento</strong>Cancelá una compra de los últimos 10 días.</Link>
        <Link href="/ayuda/pedir?tema=devolucion"><strong>Pedir una devolución</strong>Elegís la compra y seguís el pedido.</Link>
        <Link href="/ayuda/pedir?tema=imagen"><strong>Sacar una foto mía</strong>También si no tenés cuenta.</Link>
        <Link href="/ayuda/pedidos"><strong>Mis pedidos</strong>Respuestas, avisos y tus denuncias.</Link>
      </nav>
      {PREGUNTAS.map((g) => (
        <section key={g.titulo}>
          <h2>{g.titulo}</h2>
          {g.preguntas.map(({ p, r }) => (
            <details key={p}><summary>{p}<Icono n="flecha" t={18} /></summary>
              <p>{partes(r).map((x, i) => typeof x === "string" ? x : <Link key={i} href={x.ruta}>{x.texto}</Link>)}</p>
            </details>
          ))}
        </section>
      ))}
      {whatsapp && <p><a className="boton-2" href={whatsapp} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a></p>}
    </section>
  );
}

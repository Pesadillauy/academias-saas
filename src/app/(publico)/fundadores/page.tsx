import Link from "next/link";
import { redirect } from "next/navigation";
import { porcentajeComision } from "@/dominio/planes/limites";
import { enlaceWhatsapp } from "@/lib/contacto";
import { env } from "@/lib/env";
import { reglasPublicidad } from "@/lib/publicidad";
import { diasRetencion, planesCreador } from "@/lib/planes";
import { conBase } from "@/lib/rutas";
import { metadatosPublicos } from "@/lib/seo";
import { usuarioActual } from "@/lib/supabase/servidor";
import "./fundadores.css";

const descripcion = "Abrí tu academia de barbería, peluquería, color, uñas o estética. 3 meses sin costo fijo: pagás comisión solo cuando vendés.";
export const metadata = metadatosPublicos({ titulo: "Founder Pass: 3 meses sin costo fijo", descripcion, ruta: "/fundadores" });

export default async function Fundadores() {
  if (env.FOUNDER_PASS !== "1") redirect("/planes");
  const [usuario, planes, publicidad] = await Promise.all([usuarioActual(), planesCreador(), reglasPublicidad()]);
  const inicial = planes[0];
  const comision = inicial ? porcentajeComision(inicial) : null;
  const alta = usuario ? "/panel/academia/nueva" : "/registro?siguiente=/panel/academia/nueva";
  const whatsapp = enlaceWhatsapp("Hola, quiero sumar mi academia a PulsoLook con el Founder Pass.");
  const acciones = (
    <div className="fp-acciones">
      <Link className="primary-link" href={alta}>Abrir mi academia</Link>
      {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>}
    </div>
  );

  return (
    <div className="fp">
      <section className="fp-inicio">
        <div>
          <h1>Enseñá tu oficio. <em>3 meses sin costo fijo.</em></h1>
          <p>Con el Founder Pass abrís tu academia, publicás tu curso y corregís las prácticas de tus alumnos. {comision ? `Pagás ${comision} de comisión solo cuando vendés.` : "Pagás comisión solo cuando vendés."}</p>
          {acciones}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={conBase("/landing/vivo/docentes.jpg")} width={900} height={700} alt="Tres peluqueras con tijeras y cepillos en la mano" />
      </section>

      <section className="fp-bloque">
        <h2>Qué hacés con tu academia</h2>
        <dl className="fp-lista">
          <div><dt>Cursos que se desbloquean con práctica</dt><dd>Tu alumno sube su trabajo, vos lo aprobás o le pedís que lo rehaga, y recién ahí se abre el módulo siguiente.</dd></div>
          <div><dt>Clases en vivo</dt><dd>Transmitís desde el celular a los alumnos de tu curso, con chat y sin instalar nada.</dd></div>
          <div><dt>Tu marca</dt><dd>Una vitrina con tu logo, tus colores y un enlace propio para compartir en tus redes.</dd></div>
          <div><dt>Cobros en un solo lugar</dt><dd>Ves cada venta, la comisión que se descontó y lo que te queda disponible para retirar.</dd></div>
          {publicidad && publicidad.fundadores_cupo > 0 && <div><dt>Publicidad gratis para los primeros</dt><dd>Las primeras {publicidad.fundadores_cupo} academias que publiquen un curso aparecen promocionadas {publicidad.fundadores_dias} días sin pagar.</dd></div>}
        </dl>
      </section>

      <section className="fp-bloque">
        <h2>Cómo empezás</h2>
        <ol className="fp-pasos">
          <li><strong>Creá tu cuenta</strong><span>Con tu correo o con Google.</span></li>
          <li><strong>Abrí tu academia</strong><span>El Founder Pass se activa solo y corre desde ese día.</span></li>
          <li><strong>Publicá tu primer curso</strong><span>Lo revisamos antes de que salga al catálogo.</span></li>
        </ol>
      </section>

      <section className="fp-bloque">
        <h2>Preguntas frecuentes</h2>
        <div className="fp-preguntas">
          <details><summary>¿Qué pasa cuando terminan los 3 meses?</summary><p>No se cobra nada automáticamente. Te mostramos los planes en tu panel y elegís con cuál seguir.</p></details>
          <details><summary>¿Cuánto se descuenta de cada venta?</summary><p>{comision ? `${comision} de comisión de PulsoLook` : "La comisión de PulsoLook"}, calculada sobre lo que queda después del costo del medio de pago. Con un plan superior la comisión baja.</p></details>
          <details><summary>¿Cuándo puedo retirar?</summary><p>Cada venta queda retenida {diasRetencion(planes)} días por posibles reembolsos. Después pasa a tu saldo disponible y podés pedir el retiro a tu cuenta bancaria verificada. <Link href="/legales/mandato">Ver las condiciones de cobro</Link></p></details>
          {inicial && <details><summary>¿Qué incluye el plan de inicio?</summary><ul>{inicial.beneficios.map((b) => <li key={b}>{b}</li>)}</ul><p><Link href="/planes">Comparar todos los planes</Link></p></details>}
        </div>
      </section>

      <section className="fp-cierre">
        <h2>Tu primer curso puede ser el que ya enseñás en el salón.</h2>
        {acciones}
      </section>
    </div>
  );
}

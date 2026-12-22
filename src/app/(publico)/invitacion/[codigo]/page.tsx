import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { cache } from "react";
import { Avatar } from "@/componentes/ui/Avatar";
import { codigoValido, COOKIE_CUENTA } from "@/dominio/invitaciones";
import { metadatosPublicos } from "@/lib/seo";
import { crearClienteServidor } from "@/lib/supabase/servidor";

interface Anfitrion { id: string; nombre: string; usuario: string | null; avatar_url: string | null }

const quienInvita = cache(async (codigo: string): Promise<Anfitrion | null> => {
  if (!codigoValido(codigo)) return null;
  const { data } = await (await crearClienteServidor()).rpc("quien_invita", { p_codigo: codigo });
  return (data as Anfitrion[] | null)?.[0] ?? null;
});

export async function generateMetadata({ params }: PageProps<"/invitacion/[codigo]">): Promise<Metadata> {
  const { codigo } = await params;
  const a = await quienInvita(codigo);
  return {
    ...metadatosPublicos({ titulo: a?.nombre ? `${a.nombre} te invita a PulsoLook` : "Te invitaron a PulsoLook", descripcion: "Mostrá tus trabajos, aprendé con cursos y seguí a gente del oficio. Crear la cuenta es gratis.", ruta: "/invitacion/" + codigo }),
    robots: { index: false },
  };
}

/** Adonde llega quien abre un enlace de invitación. El código lo guarda proxy.ts. */
export default async function Invitacion({ params }: PageProps<"/invitacion/[codigo]">) {
  const { codigo } = await params;
  const db = await crearClienteServidor();
  const [a, { data: { user } }, galletas] = await Promise.all([quienInvita(codigo), db.auth.getUser(), cookies()]);
  const nombre = a?.nombre.trim() || "Alguien";
  if (user) return (
    <section className="vista recibir">
      <h1>{a?.id === user.id ? "Este es tu enlace" : "Ya tenés cuenta"}</h1>
      <p>{a?.id === user.id ? "Compartilo con tu gente: a vos no te suma abrirlo." : "Las invitaciones son para personas nuevas. Vos también podés invitar y sumar puntos."}</p>
      <div className="botones"><Link className="boton" href="/invitar">Invitar amigos</Link>{a && a.id !== user.id && <Link className="boton-2" href={"/perfil/" + (a.usuario || a.id)}>Ver a {nombre}</Link>}</div>
    </section>
  );
  // Al terminar el registro ve el perfil de quien le invitó, para empezar siguiéndole.
  const siguiente = encodeURIComponent(a ? "/perfil/" + (a.usuario || a.id) : "/");
  return (
    <section className="vista recibir">
      {a && <div className="quien"><Avatar nombre={nombre} foto={a.avatar_url} t={56} /><p><strong>{nombre}</strong>te invita a PulsoLook</p></div>}
      <h1>{a ? "Mostrá lo que hacés y aprendé del oficio" : "Este enlace no está completo, pero podés entrar igual"}</h1>
      <ul>
        <li>Publicá tus trabajos y seguí a colegas de tu rubro.</li>
        <li>Hacé cursos con práctica corregida por docentes y clases en vivo.</li>
        <li>Si enseñás, creá tu academia y vendé tus propios cursos.</li>
      </ul>
      <div className="botones"><Link className="boton" href={"/registro?siguiente=" + siguiente}>Crear cuenta gratis</Link><Link className="boton-2" href={"/ingresar?siguiente=" + siguiente}>Ya tengo cuenta</Link></div>
      {a && <small>{galletas.has(COOKIE_CUENTA) ? "En este navegador ya se usó una cuenta, así que la invitación no va a sumar. Para que cuente, abrí el enlace en tu propio celular." : `Si te registrás, ${nombre} va a ver tu nombre entre sus invitaciones.`}</small>}
    </section>
  );
}

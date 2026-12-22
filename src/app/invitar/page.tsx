import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { CompartirEnlace } from "@/componentes/invitar/CompartirEnlace";
import { Avatar } from "@/componentes/ui/Avatar";
import { Icono } from "@/componentes/ui/Icono";
import { PUNTOS_ACADEMIA, PUNTOS_PERSONA, resumenInvitaciones, type Insignia, type Invitacion } from "@/dominio/invitaciones";
import { env } from "@/lib/env";
import { urlSitio } from "@/lib/rutas";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Invitar amigos", robots: { index: false } };

type Fila = Invitacion & { invitado: string; perfiles: { nombre: string; usuario: string | null; avatar_url: string | null } | null; academias: { nombre: string } | null };

function estado(f: Fila) {
  if (f.anulada) return "No cuenta: la revisamos y no cumple las reglas.";
  if (f.academia_en) return f.academias ? `Participa, y ${f.academias.nombre} ya publicó un curso.` : "Participa, y su academia ya publicó un curso.";
  return f.sumo_en ? "Ya participa." : "Se registró. Suma cuando publique un trabajo o termine un módulo.";
}

export default async function Invitar() {
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/invitar");
  const [{ data: codigo }, { data: filas }, { data: insignias }] = await Promise.all([
    db.rpc("mi_codigo_invitacion"),
    db.from("invitaciones").select("invitado,sumo_en,academia_en,anulada,perfiles!invitaciones_invitado_fkey(nombre,usuario,avatar_url),academias(nombre)").eq("anfitrion", user.id).order("creado", { ascending: false }).limit(200).returns<Fila[]>(),
    db.from("badges").select("slug,nombre,descripcion,criterio").in("criterio->>tipo", ["invitaciones", "invitaciones_academia"]).returns<Insignia[]>(),
  ]);
  if (typeof codigo !== "string") return <section className="vista"><h1>Invitar amigos</h1><p role="alert">No pudimos preparar tu enlace. Volvé a intentarlo en unos minutos.</p></section>;
  const lista = filas ?? [];
  const r = resumenInvitaciones(lista);
  const niveles = (insignias ?? []).map((i) => {
    const minimo = i.criterio?.minimo ?? 1, academia = i.criterio?.tipo === "invitaciones_academia";
    return { ...i, minimo, academia, tiene: (academia ? r.academias : r.personas) >= minimo };
  }).sort((a, b) => Number(a.academia) - Number(b.academia) || a.minimo - b.minimo);
  return (
    <section className="vista invitar-pagina">
      <h1>Invitá a tu gente</h1>
      <p className="bajada">Compartí tu enlace con colegas, alumnos o academias. Cuando empiecen a participar, sumás vos.</p>
      <CompartirEnlace url={urlSitio("/invitacion/" + codigo, env.NEXT_PUBLIC_SITIO_URL)} />

      <section className="invitar-seccion">
        <h2>Qué ganás</h2>
        <dl>
          <div><dt>Por cada persona que publica un trabajo o termina un módulo</dt><dd>{PUNTOS_PERSONA} puntos</dd></div>
          <div><dt>Si además su academia publica un curso</dt><dd>{PUNTOS_ACADEMIA} puntos más</dd></div>
          <div><dt>Cada vez que sumás a alguien</dt><dd>30 días entre las recomendaciones de Explorar</dd></div>
        </dl>
      </section>

      <section className="invitar-seccion">
        <h2>Insignias para tu perfil</h2>
        <ul className="invitar-niveles">{niveles.map((n) => (
          <li key={n.slug} data-tiene={n.tiene || undefined}><Icono n="listo" /><span><strong>{n.nombre}</strong><small>{n.tiene ? "Ya está en tu perfil" : n.academia ? "Con una academia que publique un curso" : `Con ${n.minimo} ${n.minimo === 1 ? "persona" : "personas"}. ${n.minimo - r.personas === 1 ? "Te falta 1" : `Te faltan ${n.minimo - r.personas}`}.`}</small></span></li>
        ))}</ul>
      </section>

      <section className="invitar-seccion">
        <h2>Tus invitaciones</h2>
        {lista.length ? (
          <>
            <p>{r.puntos} puntos sumados{r.enCamino > 0 && `, ${r.enCamino} en camino`}.</p>
            <ul className="invitar-lista">{lista.map((f) => {
              const nombre = f.perfiles?.nombre || "Miembro", puntos = f.anulada ? 0 : resumenInvitaciones([f]).puntos;
              return <li key={f.invitado}><Avatar nombre={nombre} foto={f.perfiles?.avatar_url ?? null} t={42} /><span className="dato"><Link href={"/perfil/" + (f.perfiles?.usuario || f.invitado)}><strong>{nombre}</strong></Link><small>{estado(f)}</small></span>{puntos > 0 && <b>+{puntos}</b>}</li>;
            })}</ul>
          </>
        ) : <p>Todavía no se registró nadie con tu enlace. Acá vas a ver quién llega y cuándo suma.</p>}
      </section>

      <section className="invitar-seccion">
        <h2>Reglas</h2>
        <ul className="invitar-reglas">
          <li>Vale para personas nuevas, con el correo confirmado. Cada una cuenta una sola vez.</li>
          <li>No suma abrirte otra cuenta ni registrar a alguien en un celular o computadora donde ya se usó PulsoLook.</li>
          <li>Tu academia propia no cuenta como academia invitada.</li>
          <li>Si vemos cuentas falsas, anulamos la invitación y se descuentan sus puntos.</li>
        </ul>
      </section>
    </section>
  );
}

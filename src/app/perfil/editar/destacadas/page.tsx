import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { guardarDestacada } from "@/acciones/historias";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Historias destacadas" };
const ERRORES: Record<string, string> = { nombre: "Poné un nombre para el grupo.", elegir: "Elegí al menos una historia.", guardar: "No pudimos guardarlo. Volvé a intentarlo." };

/** Todas las historias propias, también las que ya vencieron, para dejarlas fijas en el perfil. */
export default async function EditarDestacadas({ searchParams }: PageProps<"/perfil/editar/destacadas">) {
  const sp = await searchParams;
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/perfil/editar/destacadas");
  const { data, error } = await db.from("red_medios").select("id,titulo,archivo,destacada,creado").match({ autor: user.id, tipo: "historia", estado: "visible" }).order("creado", { ascending: false }).limit(100);
  const lista = data ?? [];
  const { data: urls } = lista.length ? await db.storage.from("red-medios").createSignedUrls(lista.map((m) => m.archivo), 3600) : { data: [] };
  const nombres = [...new Set(lista.flatMap((m) => m.destacada ?? []))];
  const grupo = typeof sp.grupo === "string" && nombres.includes(sp.grupo) ? sp.grupo : "";
  return (
    <section className="vista">
      <Link href={"/perfil/" + user.id}>‹ Mi perfil</Link>
      <h1 className="mt-5">Historias destacadas</h1>
      <p>Las historias se van a las 24 horas. Las que elijas acá quedan en tu perfil, agrupadas con el nombre que quieras.</p>
      {nombres.length > 0 && <nav className="redTabs" aria-label="Grupos"><Link href="/perfil/editar/destacadas" aria-current={!grupo ? "page" : undefined}>Nuevo grupo</Link>{nombres.map((n) => <Link key={n} href={"/perfil/editar/destacadas?grupo=" + encodeURIComponent(n)} aria-current={grupo === n ? "page" : undefined}>{n}</Link>)}</nav>}
      {typeof sp.error === "string" && <p role="alert">{ERRORES[sp.error] ?? ERRORES.guardar}</p>}
      {error ? <p role="alert">No pudimos cargar tus historias. Volvé a intentarlo en unos minutos.</p>
        : !lista.length ? <div className="feed-aviso"><h2>Todavía no publicaste historias</h2><p>Cuando publiques una, vas a poder dejarla fija acá.</p><Link className="primary-link" href="/?publicar=historia">Crear una historia</Link></div>
          : (
            <form key={grupo} action={guardarDestacada} className="redForm">
              <input type="hidden" name="antes" value={grupo} />
              <label>Nombre del grupo<input name="nombre" maxLength={20} defaultValue={grupo} placeholder="Cortes, Color, Clientes…" autoComplete="off" /></label>
              <ul className="elegir-historias">{lista.map((m, i) => (
                <li key={m.id}><label>
                  <input type="checkbox" name="medio" value={m.id} defaultChecked={!!grupo && m.destacada === grupo} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {urls?.[i]?.signedUrl && (m.archivo.endsWith(".webp") ? <img src={urls[i].signedUrl} alt="" loading="lazy" /> : <video src={urls[i].signedUrl + "#t=0.1"} preload="metadata" muted playsInline />)}
                  <span>{m.titulo}{m.destacada && m.destacada !== grupo && <small>En {m.destacada}</small>}</span>
                </label></li>
              ))}</ul>
              <div className="flex flex-wrap gap-3"><BotonEnvio>Guardar</BotonEnvio>{grupo && <BotonEnvio variante="secundario" name="op" value="quitar">Quitar grupo del perfil</BotonEnvio>}</div>
            </form>
          )}
    </section>
  );
}

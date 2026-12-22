import Link from "@/componentes/ui/Enlace";
import { levantarSuspension, resolverDenuncia, revisarTrabajo } from "@/acciones/cuidado";
import { Avisos } from "@/componentes/creador/Avisos";
import { Encabezado, Vacio } from "@/componentes/ui/basicos";
import { agruparDenuncias, type FilaDenuncia } from "@/dominio/cuidado";
import { fechaCorta, haceCuanto } from "@/dominio/fecha";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { redirect } from "next/navigation";

export const metadata = { title: "Cuidado" };

interface Denuncia extends FilaDenuncia { destino: string | null; copia: string | null; ruta: string | null; perfiles: { nombre: string } | null; denuncia_tipos: { nombre: string; retiro_columna: string | null; borrar: boolean } }
interface EnRevision { id: string; autor: string; texto: string; creado: string; fotos: number; perfiles: { nombre: string } | null }

export default async function Cuidado({ searchParams }: PageProps<"/admin/cuidado">) {
  const sp = await searchParams;
  const db = await crearClienteServidor();
  // Lo escondido no lo ve nadie más que su autor: acá se lee con la clave del servidor, así que primero se comprueba quién entra.
  if (!(await db.rpc("es_admin")).data) redirect("/");
  const admin = crearClienteAdmin();
  const [{ data: filas }, { data: espera }, { data: suspendidas }] = await Promise.all([
    db.from("red_avisos").select("id, tipo, elemento, motivo, detalle, creado, destino, copia, ruta, perfiles!red_avisos_destino_fkey(nombre), denuncia_tipos(nombre, retiro_columna, borrar)").eq("resuelto", false).order("creado").limit(300).returns<Denuncia[]>(),
    admin.from("trabajos").select("id, autor, texto, creado, fotos, perfiles!trabajos_autor_fkey(nombre)").eq("estado", "revision").order("creado").limit(60).returns<EnRevision[]>(),
    db.from("suspensiones").select("perfil, hasta, motivo, perfiles(nombre)").gt("hasta", new Date().toISOString()).order("creado", { ascending: false }).returns<{ perfil: string; hasta: string; motivo: string; perfiles: { nombre: string } | null }[]>(),
  ]);
  const grupos = agruparDenuncias(filas ?? []);
  const denunciados = new Set(grupos.map((g) => g.principal.elemento));
  const porRevisar = (espera ?? []).filter((t) => !denunciados.has(t.id));

  // Reincidencias: cuántas veces ya se le retiró algo o se lo suspendió.
  const personas = [...new Set(grupos.flatMap((g) => g.principal.destino ?? []))];
  const { data: antes } = personas.length ? await db.from("red_avisos").select("destino, elemento").in("destino", personas).in("resolucion", ["retirado", "suspendido"]).returns<{ destino: string; elemento: string }[]>() : { data: [] };
  const faltas = (p: string | null) => new Set((antes ?? []).filter((a) => a.destino === p).map((a) => a.elemento)).size;

  const deTipo = (t: string) => grupos.filter((g) => g.principal.tipo === t).map((g) => g.principal.elemento);
  const { data: medios } = deTipo("medio").length ? await admin.from("red_medios").select("id, archivo").in("id", deTipo("medio")) : { data: [] };
  const rutas = [...deTipo("trabajo").map((id) => [id, `${grupos.find((g) => g.principal.elemento === id)!.principal.destino}/${id}.webp`]), ...porRevisar.flatMap((t) => Array.from({ length: t.fotos }, (_, i) => [t.id, `${t.autor}/${t.id}${i ? `-${i + 1}` : ""}.webp`]))];
  const [{ data: a }, { data: b }] = await Promise.all([
    rutas.length ? admin.storage.from("trabajos").createSignedUrls(rutas.map(([, r]) => r), 3600) : { data: [] },
    medios?.length ? admin.storage.from("red-medios").createSignedUrls(medios.map((m) => m.archivo), 3600) : { data: [] },
  ]);
  const vistas = new Map<string, { url: string; video: boolean }[]>();
  const sumar = (id: string, url: string | null | undefined, video = false) => { if (url) vistas.set(id, [...(vistas.get(id) ?? []), { url, video }]); };
  rutas.forEach(([id], i) => sumar(id, a?.[i]?.signedUrl));
  (medios ?? []).forEach((m, i) => sumar(m.id, b?.[i]?.signedUrl, !m.archivo.endsWith(".webp")));
  const ahora = new Date().getTime();

  return (
    <>
      <Encabezado titulo="Cuidado de la comunidad" subtitulo="Lo que denunciaron, los trabajos donde aparecen menores y las cuentas suspendidas." />
      <Avisos sp={sp} />
      {!grupos.length && !porRevisar.length && !suspendidas?.length && <Vacio titulo="No hay nada para revisar" texto="Cuando alguien denuncie algo te avisamos y lo resolvés desde acá." />}

      {grupos.length > 0 && <h2 className="mb-3 font-display text-xl font-semibold">Denuncias</h2>}
      {grupos.map(({ principal: d, todas, motivos }) => {
        const t = d.denuncia_tipos, retirable = t.borrar || !!t.retiro_columna, previas = faltas(d.destino);
        return (
          <article key={d.id} className="denuncia">
            <div className="denuncia-datos">
              <Miniaturas vistas={vistas.get(d.elemento)} />
              <div>
                <h3>{motivos.join(" · ")}</h3>
                <p>{todas.length === 1 ? "Una persona denunció" : `${todas.length} personas denunciaron`} {t.nombre}{d.perfiles && d.destino && <> de <Link href={"/perfil/" + d.destino}>{d.perfiles.nombre || "un miembro"}</Link></>}, {haceCuanto(d.creado, ahora)}.{d.ruta && <> <Link href={d.ruta}>Abrir</Link></>}</p>
                {previas > 0 && <p>Ya le retiramos algo o lo suspendimos {previas === 1 ? "una vez" : `${previas} veces`}.</p>}
                {todas.filter((x) => x.detalle).map((x) => <p key={x.id}>Quien denuncia dice: {x.detalle}</p>)}
                {d.copia && <blockquote>{d.copia}</blockquote>}
              </div>
            </div>
            <form action={resolverDenuncia}>
              <input type="hidden" name="id" value={d.id} />
              <label>Mensaje para quien publicó (opcional)<textarea name="nota" rows={2} maxLength={400} placeholder="Explicale qué regla no respetó" /></label>
              {d.destino && <label>Suspender la cuenta<select name="dias" defaultValue="0"><option value="0">No suspender</option><option value="7">7 días</option><option value="30">30 días</option><option value="36500">Sin fecha de vuelta</option></select></label>}
              <div>
                <button className="boton-2" name="decision" value="bien">Está bien, no hacer nada</button>
                {d.destino && !retirable && <button className="boton" name="decision" value="suspender">Suspender la cuenta</button>}
                {d.destino && retirable && <button className="boton-2" name="decision" value="suspender">Suspender sin retirar</button>}
                {retirable && <button className="boton" name="decision" value="retirar">Retirar</button>}
              </div>
            </form>
          </article>
        );
      })}

      {porRevisar.length > 0 && <h2 className="mb-3 mt-10 font-display text-xl font-semibold">Trabajos con menores</h2>}
      {porRevisar.map((t) => (
        <article key={t.id} className="denuncia">
          <div className="denuncia-datos">
            <Miniaturas vistas={vistas.get(t.id)} />
            <div><h3><Link href={"/perfil/" + t.autor}>{t.perfiles?.nombre || "Miembro"}</Link></h3><p>{haceCuanto(t.creado, ahora)}. Dice que tiene la autorización de su madre, padre o tutor.</p><blockquote>{t.texto}</blockquote></div>
          </div>
          <form action={revisarTrabajo}>
            <input type="hidden" name="id" value={t.id} />
            <label>Mensaje si no se publica (opcional)<textarea name="nota" rows={2} maxLength={400} /></label>
            <div><button className="boton-2" name="decision" value="rechazar">No publicar</button><button className="boton" name="decision" value="aprobar">Publicar</button></div>
          </form>
        </article>
      ))}

      {!!suspendidas?.length && <h2 className="mb-3 mt-10 font-display text-xl font-semibold">Cuentas suspendidas</h2>}
      {suspendidas?.map((s) => (
        <article key={s.perfil} className="denuncia">
          <h3><Link href={"/perfil/" + s.perfil}>{s.perfiles?.nombre || "Miembro"}</Link></h3>
          <p>{Date.parse(s.hasta) - ahora > 3650 * 86400000 ? "Sin fecha de vuelta" : `Hasta el ${fechaCorta(s.hasta)}`}. {s.motivo}</p>
          <form action={levantarSuspension}><input type="hidden" name="perfil" value={s.perfil} /><div><button className="boton-2">Quitar la suspensión</button></div></form>
        </article>
      ))}
    </>
  );
}

function Miniaturas({ vistas }: { vistas?: { url: string; video: boolean }[] }) {
  return vistas?.map(({ url, video }) => video
    ? <video key={url} src={url + "#t=0.1"} controls preload="metadata" playsInline />
    // eslint-disable-next-line @next/next/no-img-element
    : <a key={url} href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="Foto para revisar" /></a>);
}

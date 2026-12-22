import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { participar } from "@/acciones/comunidad";
import { relacion } from "@/acciones/red";
import { FiltroRubros } from "@/componentes/comun/FiltroRubros";
import { Reintentar } from "@/componentes/comun/Reintentar";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Vista } from "@/componentes/comun/Vista";
import { Historias } from "@/componentes/red/Historias";
import { BotonPista } from "@/componentes/red/Musica";
import { Publicar } from "@/componentes/red/Publicar";
import { Avatar } from "@/componentes/ui/Avatar";
import { Icono } from "@/componentes/ui/Icono";
import { haceCuanto } from "@/dominio/fecha";
import { listarRubros } from "@/lib/catalogo";
import { misGustos } from "@/lib/gustos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

type Persona = { nombre: string; avatar_url: string | null };
type Entrada = { id: string; autor: string; texto: string; creado: string; perfiles: Persona };
type Trabajo = Entrada & { rubro_id?: string | null; respuestas: Entrada[]; aplausos: { autor: string }[] };
type Extra = { id: string; musica: string | null; lugar: string | null };

const avisos: Record<string, string> = {
  archivo: "Se retiró la publicación, pero quedó pendiente borrar el archivo.",
  guardar: "No pudimos guardar el cambio. Volvé a intentarlo.",
};
const MOTIVOS = ["Acoso", "Discriminación", "Contenido sexual", "Spam o fraude", "Otro"];

export async function Muro({sp,compacto=false,perfil,guardados=false,trabajo}:{perfil?:string;/** Solo esta publicación. */trabajo?:string;guardados?:boolean;sp:Record<string,string|string[]|undefined>;compacto?:boolean}) {
  const pagina = Math.max(1, Math.min(100000, parseInt(String(sp.p), 10) || 1));
  const db = await crearClienteServidor();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=/comunidad");
  const tag=typeof sp.tag==="string"&&/^[\p{L}\d]{1,60}$/u.test(sp.tag)?sp.tag:"";
  const {data:guardadosDB}=await db.from("red_guardados").select("trabajo").eq("actor",user.id);
  const ids=(guardadosDB??[]).map(r=>r.trabajo);
  const siguiendo=sp.siguiendo==="1"&&!perfil?((await db.from("red_seguidores").select("destino").eq("actor",user.id)).data??[]).map(r=>r.destino as string):null;
  const rubros=await listarRubros();
  const rubro=rubros.find(r=>r.slug===sp.rubro);
  // "Para vos": el orden lo decide la base según los gustos. Sin gustos, sin la migración 0017 o con un filtro, lo más nuevo primero.
  const paraVos=!perfil&&!trabajo&&!guardados&&!tag&&!rubro&&!siguiendo&&(await misGustos()).length>0
    ?(await db.rpc("trabajos_para_mi",{p_desde:(pagina-1)*10,p_limite:11})).data as {id:string}[]|null:null;
  const armar=(conRubro:boolean)=>{
  const consulta=db.from("trabajos")
    .select(
      "id,autor,texto,creado,"+(conRubro?"rubro_id,":"")+"perfiles!trabajos_autor_fkey(nombre,avatar_url),respuestas!respuestas_trabajo_fkey(id,autor,texto,creado,perfiles!respuestas_autor_fkey(nombre,avatar_url)),aplausos!aplausos_trabajo_fkey(autor)",
    )
    ;
  if(paraVos)return consulta.in("id",paraVos.map(t=>t.id)).order("creado",{referencedTable:"respuestas"}).returns<Trabajo[]>();
  if(trabajo)consulta.eq("id",trabajo);
  if(guardados)consulta.in("id",ids.length?ids:["00000000-0000-0000-0000-000000000000"]);
  else if(perfil)consulta.eq("autor",perfil);
  if(tag)consulta.ilike("texto","%#"+tag+"%");
  if(rubro&&conRubro)consulta.eq("rubro_id",rubro.id);
  if(siguiendo)consulta.in("autor",siguiendo.length?siguiendo:["00000000-0000-0000-0000-000000000000"]);
  return consulta.order("creado", { ascending: false })
    .order("creado", { referencedTable: "respuestas" })
    .range((pagina - 1) * 10, pagina * 10)
    .returns<Trabajo[]>();
  };
  const ruta=perfil?"/perfil/"+perfil+"?vista="+(guardados?"guardados":"trabajos"):"/comunidad?tag="+encodeURIComponent(tag)+"&siguiendo="+(sp.siguiendo==="1"?"1":"0")+(rubro?"&rubro="+rubro.slug:"");
  let { data, error } = await armar(true);
  // Base sin la migración 0012: el feed sigue funcionando sin rubros.
  const conRubros = error?.code !== "42703";
  if (!conRubros) ({ data, error } = await armar(false));
  if (paraVos && data) data = paraVos.flatMap((p) => data!.find((t) => t.id === p.id) ?? []);
  const lista = data?.slice(0, 10) ?? [];
  const rutas = lista.map((t) => t.autor + "/" + t.id + ".webp");
  const fotos = rutas.length
    ? (await db.storage.from("trabajos").createSignedUrls(rutas, 3600)).data
    : [];
  // Música y lugar llegan con la migración 0014; sin ella el muro funciona igual.
  const [{ data: extras, error: sinExtras }, { data: yo }] = await Promise.all([
    db.from("trabajos").select("id,musica,lugar").in("id", lista.map((t) => t.id)).returns<Extra[]>(),
    db.from("perfiles").select("nombre,avatar_url").eq("id", user.id).maybeSingle(),
  ]);
  const ahora = new Date().getTime();
  const publicar = typeof sp.publicar === "string" ? sp.publicar : undefined;
  const solo = !!perfil || !!trabajo;
  // Rubros con cursos publicados: desde cada trabajo se llega a aprender esa técnica.
  const conCursos = new Set(((await db.from("cursos").select("rubro_id").eq("estado", "publicado").in("rubro_id", lista.flatMap((t) => t.rubro_id ?? []))).data ?? []).map((c) => c.rubro_id));
  const base = compacto ? "/?" : "/comunidad?";
  // Mirar un rubro o abrir un trabajo enseña qué le interesa.
  const mirado = rubro?.slug ?? (trabajo && lista[0]?.autor !== user.id ? rubros.find((r) => r.id === lista[0]?.rubro_id)?.slug : undefined);
  return (
    <div className={solo || compacto ? "muro" : "vista muro"}>
      {mirado && <Vista rubro={mirado} cuenta />}
      {!compacto && !solo && <h1>Comunidad</h1>}
      {!solo && <Historias uid={user.id} modo="circulos" nombre={yo?.nombre} foto={yo?.avatar_url} publicar={base + "publicar=historia"} />}
      {!solo && !error && <Publicar nombre={yo?.nombre ?? ""} foto={yo?.avatar_url} rubros={conRubros ? rubros.map((r) => ({ slug: r.slug, nombre: r.nombre_corto || r.nombre })) : []} rubro={rubro?.slug} extras={!sinExtras} abrir={publicar} />}
      {!solo && (
        <div className="muro-filtros">
          <nav className="pestanas" aria-label="Qué trabajos ver">
            <Link href={base} aria-current={!siguiendo ? "page" : undefined}>Para vos</Link>
            <Link href={base + "siguiendo=1"} aria-current={siguiendo ? "page" : undefined}>Siguiendo</Link>
            <Link href={"/perfil/" + user.id + "?vista=guardados"}>Guardados</Link>
          </nav>
          {conRubros && <FiltroRubros rubros={rubros} actual={rubro?.slug} enlace={(r) => base + (siguiendo ? "siguiendo=1&" : "") + (tag ? "tag=" + encodeURIComponent(tag) + "&" : "") + (r ? "rubro=" + r : "")} />}
          {tag && <Link className="muro-tag" href="/comunidad">#{tag}<Icono n="cerrar" t={14} /></Link>}
        </div>
      )}
      {typeof sp.error === "string" && <p role="alert" className="text-red-700">{avisos[sp.error] || avisos.guardar}</p>}
      {error && <div className="feed-aviso" role="alert"><h2>No pudimos cargar la comunidad</h2><p>Puede ser tu conexión o algo pasajero de nuestro lado.</p><Reintentar/></div>}
      {!error && !lista.length && (
        <div className="feed-aviso">
          <h2>{trabajo?"Ese trabajo ya no está":pagina>1?"Llegaste al final":guardados?"Todavía no guardaste trabajos":siguiendo?"Todavía no hay trabajos de las personas que seguís":rubro?"Todavía no hay trabajos de "+rubro.nombre.toLowerCase():"Todavía no hay trabajos"}</h2>
          <p>{trabajo?"Lo borraron o no tenés acceso.":pagina>1?"No hay más trabajos para mostrar.":guardados?"Tocá Guardar en un trabajo de la comunidad para encontrarlo acá.":perfil?"Cuando publique un trabajo lo vas a ver acá.":"Publicá el primero: contá qué técnica usaste y pedí consejos."}</p>
          {pagina>1||guardados||siguiendo
            ? <Link className="primary-link" href={compacto?"/":"/comunidad"}>Ver toda la comunidad</Link>
            : !solo && <Link className="primary-link" href={base+(rubro?"rubro="+rubro.slug+"&":"")+"publicar=trabajo"} scroll={false}>Publicar el primero</Link>}
        </div>
      )}
      {lista.map((t, i) => {
        const gusto = t.aplausos.some((a) => a.autor === user.id);
        const guardado = ids.includes(t.id);
        const url = fotos?.[i]?.signedUrl;
        const extra = extras?.find((e) => e.id === t.id);
        const suRubro = rubros.find((r) => r.id === t.rubro_id);
        const [ultimas, previas] = [t.respuestas.slice(-2), t.respuestas.slice(0, -2)];
        return (
          <article id={"trabajo-" + t.id} key={t.id} className="trabajo">
            <header>
              <Link href={"/perfil/" + t.autor}><Avatar nombre={t.perfiles.nombre} foto={t.perfiles.avatar_url} /></Link>
              <div>
                <Link href={"/perfil/" + t.autor}><strong>{t.perfiles.nombre || "Miembro"}</strong></Link>
                <p>
                  {suRubro && <><Link href={"/comunidad?rubro=" + suRubro.slug}>{suRubro.nombre_corto || suRubro.nombre}</Link> · </>}
                  <time dateTime={t.creado}>{haceCuanto(t.creado, ahora)}</time>
                  {extra?.lugar && <> · {extra.lugar}</>}
                </p>
              </div>
              <details className="menu">
                <summary aria-label="Opciones"><Icono n="opciones" /></summary>
                {t.autor === user.id
                  ? <form action={participar}><input type="hidden" name="id" value={t.id} /><button name="accion" value="borrar">Eliminar trabajo</button></form>
                  : <form action={relacion}><input name="destino" type="hidden" value={t.autor} /><input name="trabajo" type="hidden" value={t.id} /><label>Motivo<select name="motivo">{MOTIVOS.map((m) => <option key={m}>{m}</option>)}</select></label><button name="accion" value="denunciar">Enviar denuncia</button></form>}
              </details>
            </header>
            <div className="trabajo-foto">
              {url ? <Image unoptimized src={url} alt={t.texto} width={1440} height={1440} priority={i === 0} /> : <p>Foto no disponible</p>}
              {extra?.musica && <BotonPista archivo={extra.musica} />}
            </div>
            <div className="trabajo-acciones">
              <form action={participar}><input type="hidden" name="id" value={t.id} /><button aria-pressed={gusto} aria-label={gusto ? "Quitar me gusta" : "Me gusta"} name="accion" value={gusto ? "quitar" : "like"}><Icono n="corazon" t={24} lleno={gusto} />{t.aplausos.length || ""}</button></form>
              <label htmlFor={"c-" + t.id}><Icono n="comentario" t={23} /><span className="sr-only">Comentar</span>{t.respuestas.length || ""}</label>
              <form action={relacion}><input name="destino" type="hidden" value={t.autor} /><input name="trabajo" type="hidden" value={t.id} /><button className="guardado" aria-pressed={guardado} name="accion" value={guardado ? "quitar" : "guardar"}><Icono n="guardar" t={22} lleno={guardado} />{guardado ? "Guardado" : "Guardar"}</button></form>
            </div>
            <p className="trabajo-texto">{t.texto.split(/(#[\p{L}\d]+)/gu).map((x,j)=>j%2?<Link key={j} href={"/comunidad?tag="+encodeURIComponent(x.slice(1))}>{x}</Link>:x)}</p>
            {suRubro && conCursos.has(suRubro.id) && t.autor !== user.id && <Link className="aprender" href={"/explorar?rubro=" + suRubro.slug}>Cursos de {suRubro.nombre.toLowerCase()}<Icono n="flecha" t={14} /></Link>}
            {previas.length > 0 && <details className="previas"><summary>Ver {previas.length === 1 ? "un comentario anterior" : previas.length + " comentarios anteriores"}</summary>{previas.map((r) => <Comentario key={r.id} r={r} propio={r.autor === user.id} />)}</details>}
            {ultimas.map((r) => <Comentario key={r.id} r={r} propio={r.autor === user.id} />)}
            <form action={participar} className="comentar">
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="accion" value="comentar" />
              <input id={"c-" + t.id} name="texto" required maxLength={400} aria-label="Comentario" placeholder="Dejá un consejo o una pregunta" autoComplete="off" />
              <BotonEnvio variante="secundario" textoCargando="Enviando…">Enviar</BotonEnvio>
            </form>
          </article>
        );
      })}
      {(pagina > 1 || (data && data.length > 10)) && (
        <nav className="flex justify-between text-primario">
          {pagina > 1 && <Link href={ruta + "&p=" + (pagina - 1)}>Más recientes</Link>}
          {data && data.length > 10 && <Link className="ml-auto" href={ruta + "&p=" + (pagina + 1)}>Más antiguos</Link>}
        </nav>
      )}
    </div>
  );
}

function Comentario({ r, propio }: { r: Entrada; propio: boolean }) {
  return (
    <div className="comentario">
      <Avatar nombre={r.perfiles.nombre} foto={r.perfiles.avatar_url} t={28} />
      <p><Link href={"/perfil/" + r.autor}><strong>{r.perfiles.nombre || "Miembro"}</strong></Link> {r.texto}</p>
      {propio && <form action={participar}><input type="hidden" name="id" value={r.id} /><button name="accion" value="borrarComentario">Eliminar</button></form>}
    </div>
  );
}

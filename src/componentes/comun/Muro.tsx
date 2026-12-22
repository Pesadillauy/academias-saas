import {Medios} from "@/componentes/red/Medios";
import {relacion} from "@/acciones/red";
import { FotoTrabajo } from "@/componentes/comun/FotoTrabajo";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { participar } from "@/acciones/comunidad";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";

import { Practicas } from "@/componentes/landing/InicioAcademia";
type Entrada = {
  id: string;
  autor: string;
  texto: string;
  creado: string;
  perfiles: { nombre: string };
};
type Trabajo = Entrada & {
  respuestas: Entrada[];
  aplausos: { autor: string }[];
};
const tarjeta =
  "space-y-4 rounded-2xl border border-borde bg-tarjeta p-5 shadow-sm";
const campo = "w-full min-w-0 rounded-xl border border-borde p-3 text-sm";
const avisos: Record<string, string> = {
  foto: "Agregá una descripción y una foto JPG, PNG o WebP de hasta 5 MB.",
  archivo: "Se retiró la publicación, pero quedó pendiente borrar el archivo.",
  guardar: "No pudimos guardar el cambio. Volvé a intentarlo.",
};

function Borrar({
  id,
  comentario = false,
}: {
  id: string;
  comentario?: boolean;
}) {
  return (
    <form action={participar}>
      <input type="hidden" name="id" value={id} />
      <button
        className="text-xs text-suave hover:text-red-700"
        name="accion"
        value={comentario ? "borrarComentario" : "borrar"}
      >
        Eliminar
      </button>
    </form>
  );
}

export async function Muro({sp,compacto=false,perfil,guardados=false}:{perfil?:string;guardados?:boolean;sp:Record<string,string|string[]|undefined>;compacto?:boolean}) {
  const pagina = Math.max(1, Math.min(100000, parseInt(String(sp.p), 10) || 1));
  const db = await crearClienteServidor();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=/comunidad");
  const tag=typeof sp.tag==="string"&&/^[\p{L}\d]{1,60}$/u.test(sp.tag)?sp.tag:"";
  const {data:guardadosDB}=await db.from("red_guardados").select("trabajo").eq("actor",user.id);
  const ids=(guardadosDB??[]).map(r=>r.trabajo);
  const consulta=db.from("trabajos")
    .select(
      "id,autor,texto,creado,perfiles!trabajos_autor_fkey(nombre),respuestas!respuestas_trabajo_fkey(id,autor,texto,creado,perfiles!respuestas_autor_fkey(nombre)),aplausos!aplausos_trabajo_fkey(autor)",
    )
    ;
  if(guardados)consulta.in("id",ids.length?ids:["00000000-0000-0000-0000-000000000000"]);
  else if(perfil)consulta.eq("autor",perfil);
  if(tag)consulta.ilike("texto","%#"+tag+"%");
  if(sp.siguiendo==="1"&&!perfil){
   const {data}=await db.from("red_seguidores").select("destino").eq("actor",user.id);
   consulta.in("autor",data?.length?data.map(r=>r.destino):["00000000-0000-0000-0000-000000000000"])
  }
  const ruta=perfil?"/perfil/"+perfil+"?vista="+(guardados?"guardados":"trabajos"):"/comunidad?tag="+encodeURIComponent(tag)+"&siguiendo="+(sp.siguiendo==="1"?"1":"0");
  const { data, error } = await consulta.order("creado", { ascending: false })
    .order("creado", { referencedTable: "respuestas" })
    .range((pagina - 1) * 10, pagina * 10)
    .returns<Trabajo[]>();
  const lista = data?.slice(0, 10) ?? [];
  const rutas = lista.map((t) => t.autor + "/" + t.id + ".webp");
  const fotos = rutas.length
    ? (await db.storage.from("trabajos").createSignedUrls(rutas, 3600)).data
    : [];
  return (
    <div className={compacto?"space-y-4":"vista space-y-6"}>
      {!compacto&&<header>
        <h1 className="font-display text-3xl font-bold">Comunidad</h1>
        <p className="mt-2 text-suave">
          Compartí tus trabajos con los miembros de todas las academias.
        </p>
      <nav className="redTabs"><Link href="/comunidad">Todos</Link><Link href="/comunidad?siguiendo=1">Siguiendo</Link><Link href={"/perfil/"+user.id+"?vista=guardados"}>Guardados</Link>{tag&&<Link href="/comunidad">#{tag} ×</Link>}</nav><Practicas cuenta={user.id}/></header>}{!perfil&&<Medios inicio/>}
      {typeof sp.error === "string" && (
        <p role="alert" className="text-red-700">
          {avisos[sp.error] || avisos.guardar}
        </p>
      )}
      {error ? (
        <p role="alert">El muro no está disponible en este momento.</p>
      ) : !perfil && (
        <form action={participar} className={tarjeta}>
          <input type="hidden" name="inicio" value={compacto?"1":""}/>
          <input type="hidden" name="accion" value="publicar" />
          <textarea
            className={campo}
            name="texto"
            required
            maxLength={800}
            aria-label="Descripción del trabajo"
            placeholder="¿Qué técnica usaste? ¿Sobre qué te gustaría recibir consejos?"
          />
          <FotoTrabajo />
          <BotonEnvio textoCargando="Publicando…">Publicar trabajo</BotonEnvio>
        </form>
      )}
      {!error && !lista.length && (
        <p className="text-center text-suave">
          {pagina === 1
            ? guardados?"Todavía no guardaste trabajos.":"Todavía no hay trabajos para mostrar."
            : "No hay más trabajos."}
        </p>
      )}
      {lista.map((t, i) => {
        const gusto = t.aplausos.some((a) => a.autor === user.id);
        const url = fotos?.[i]?.signedUrl;
        return (
          <article id={"trabajo-"+t.id} key={t.id} className={tarjeta}>
            <header className="flex items-center justify-between gap-2">
              <div>
                <Link href={"/perfil/"+t.autor}><strong>{t.perfiles.nombre||"Miembro"}</strong></Link>
                <time className="ml-2 text-xs text-suave" dateTime={t.creado}>
                  {new Date(t.creado).toLocaleDateString("es-UY")}
                </time>
              </div>
              {t.autor === user.id && <Borrar id={t.id} />}
            </header>
            {url ? (
              <Image
                unoptimized
                src={url}
                alt={t.texto}
                width={1440}
                height={1440}
                className="max-h-[70vh] w-full rounded-xl bg-fondo object-contain h-auto"
              />
            ) : (
              <p>Foto no disponible</p>
            )}
            <p className="whitespace-pre-wrap break-words">{t.texto.split(/(#[\p{L}\d]+)/gu).map((x,j)=>j%2?<Link className="text-lima" key={j} href={"/comunidad?tag="+encodeURIComponent(x.slice(1))}>{x}</Link>:x)}</p>
            <form action={relacion} className="redTabs"><input name="destino" type="hidden" value={t.autor}/><input name="trabajo" type="hidden" value={t.id}/><button name="accion" value={ids.includes(t.id)?"quitar":"guardar"}>{ids.includes(t.id)?"Quitar de guardados":"Guardar"}</button>
            {t.autor!==user.id&&<details><summary>Denunciar</summary><select aria-label="Motivo" name="motivo"><option>Acoso</option><option>Discriminación</option><option>Contenido sexual</option><option>Spam o fraude</option><option>Otro</option></select><button name="accion" value="denunciar">Enviar denuncia</button></details>}</form>
            <form
              action={participar}
              className="flex gap-5 border-y border-borde py-3 text-sm"
            >
              <input type="hidden" name="id" value={t.id} />
              <button
                aria-pressed={gusto}
                className="font-semibold aria-pressed:text-rose-600"
                name="accion"
                value={gusto ? "quitar" : "like"}
              >
                {gusto ? "♥" : "♡"} Me gusta · {t.aplausos.length}
              </button>
              <span>Comentarios · {t.respuestas.length}</span>
            </form>
            {t.respuestas.map((r) => (
              <div key={r.id} className="flex justify-between gap-3 text-sm">
                <p className="min-w-0 break-words">
                  <Link href={"/perfil/"+r.autor}><strong>{r.perfiles.nombre||"Miembro"}</strong></Link> {r.texto}
                </p>
                {r.autor === user.id && <Borrar id={r.id} comentario />}
              </div>
            ))}
            <form action={participar} className="flex gap-2">
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="accion" value="comentar" />
              <input
                className={campo}
                name="texto"
                required
                maxLength={400}
                aria-label="Comentario"
                placeholder="Escribí un comentario…"
              />
              <BotonEnvio variante="secundario">Comentar</BotonEnvio>
            </form>
          </article>
        );
      })}
      <nav className="flex justify-between text-primario">
        {pagina > 1 && (
          <Link href={ruta+"&p=" + (pagina - 1)}>Más recientes</Link>
        )}
        {data && data.length > 10 && (
          <Link className="ml-auto" href={ruta+"&p=" + (pagina + 1)}>
            Más antiguos
          </Link>
        )}
      </nav>
    </div>
  );
}

import Link from "@/componentes/ui/Enlace";
import {notFound,redirect} from "next/navigation";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import {relacion} from "@/acciones/red";
import {Denunciar} from "@/componentes/cuidado/Denunciar";
import {SELECT_TARJETA,type CursoTarjeta} from "@/lib/tipos";
import {GrillaCursos} from "@/componentes/catalogo/TarjetaCurso";
import {CabeceraPerfil} from "@/componentes/tema/CabeceraPerfil";
import {ProveedorTema} from "@/componentes/tema/ProveedorTema";
import {normalizarEstilo,SECCIONES_PERFIL,seccionesVisibles} from "@/dominio/estilo";
import {Instagram} from "@/componentes/perfil/Instagram";
import {Local} from "@/componentes/perfil/Local";
import {Redes} from "@/componentes/perfil/Redes";
import {normalizarLocal} from "@/dominio/ficha-local";
import {enlacesRedes,vitrinaInstagram} from "@/dominio/redes";
import {BotonTurno} from "@/componentes/turnos/BotonTurno";
import {enlaceReserva} from "@/lib/turnos";
import {Avatar} from "@/componentes/ui/Avatar";
import {DesafiosGanados} from "@/componentes/desafios/DesafioInicio";
import {Destacadas} from "@/componentes/red/Historias";
import {TarjetaMentoria} from "@/componentes/mentoria/TarjetaMentoria";
import "@/componentes/mentoria/mentoria.css";
import {ofertasMentoria} from "@/lib/mentorias";
import {Muro} from "@/componentes/comun/Muro";
import {Insignias} from "@/componentes/invitar/Insignias";
import {CuadriculaTomas,CuadriculaTrabajos} from "@/componentes/comun/CuadriculaPerfil";
export default async function PerfilSocial({params,searchParams}:PageProps<"/perfil/[usuario]">){
 const {usuario}=await params,sp=await searchParams;
 const db=await crearClienteServidor(),user = await usuarioActual();
 if(!user)redirect("/ingresar?siguiente="+encodeURIComponent("/perfil/"+usuario));
 const {data:p}=await db.from("perfiles").select("id,usuario,nombre,avatar_url,portada_perfil,bio,oficio,especialidades,ciudad,pais,experiencia,sitio_perfil,texto_sitio").eq(/^[a-f0-9-]{36}$/i.test(usuario)?"id":"usuario",usuario).maybeSingle();
 if(!p||!(await db.rpc("red_visible",{otro:p.id})).data)notFound();
 const mio=p.id===user.id;
 const {data:insignia}=await db.rpc("red_insignia",{persona:p.id});
 const [seguidores,seguidos,estado,cursos,trabajos]=await Promise.all([
 db.from("red_seguidores").select("actor",{count:"exact",head:true}).eq("destino",p.id),
 db.from("red_seguidores").select("destino",{count:"exact",head:true}).eq("actor",p.id),
 db.from("red_seguidores").select("actor").match({actor:user.id,destino:p.id}).maybeSingle(),
 db.from("cursos").select(SELECT_TARJETA).eq("instructor_id",p.id).eq("estado","publicado"),
 db.from("trabajos").select("id",{count:"exact",head:true}).eq("autor",p.id)]);
 // Consulta aparte: sin la migración 0013 el perfil sigue abriendo, con el estilo de la marca.
 const estilo=normalizarEstilo((await db.from("perfiles").select("estilo").eq("id",p.id).maybeSingle()).data?.estilo);
 // Igual que el estilo: sin la migración 0021 solo queda la página propia.
 const [{data:extra},{data:lugares},reserva]=await Promise.all([
 db.from("perfiles").select("redes,local_fisico").eq("id",p.id).maybeSingle(),
 db.from("academia_miembros").select("academias(slug,nombre,logo_url)").eq("perfil_id",p.id).order("creado_en").limit(4).returns<{academias:{slug:string;nombre:string;logo_url:string|null}|null}[]>(),
 enlaceReserva(db,{perfil_id:p.id})]);
 const local=normalizarLocal(extra?.local_fisico),instagram=vitrinaInstagram(extra?.redes);
 const enlaces=enlacesRedes({...extra?.redes,sitio:p.sitio_perfil}).map(e=>e.red==="sitio"&&p.texto_sitio?{...e,nombre:p.texto_sitio as string}:e);
 const [mentoria]=await ofertasMentoria(db,{docente:p.id});
 const secciones=seccionesVisibles(estilo,SECCIONES_PERFIL);
 const pagina=Math.max(1,Math.min(10000,parseInt(String(sp.g),10)||1));
 const ruta="/perfil/"+encodeURIComponent(p.usuario||p.id);
 const foto=(v:unknown)=>typeof v==="string"&&/^https:\/\/[a-z0-9.-]+\//i.test(v)?v:null;
 const lista=cursos.data as unknown as CursoTarjeta[]||[];
 const pestanas:[string,string][]=[...secciones.map(k=>[k,SECCIONES_PERFIL[k]] as [string,string]),...(instagram?[["instagram","Instagram"] as [string,string]]:[]),...(local?[["local","El local"] as [string,string]]:[])];
 const permitidas:string[]=[...pestanas.map(([k])=>k),"seguidores","seguidos",...(mio?["guardados"]:[])];
 const vista=typeof sp.vista==="string"&&permitidas.includes(sp.vista)?sp.vista:secciones[0];
 return <ProveedorTema tema={estilo}><section className="vista redSocial">
 <CabeceraPerfil persona estilo={estilo} nombre={p.nombre||"Miembro"} logo={foto(p.avatar_url)} portada={foto(p.portada_perfil)} detalle={[p.usuario&&"@"+p.usuario,insignia&&"✓ "+insignia+" · Perfil verificado"].filter(Boolean).join(" · ")}/>
 <p>{[p.oficio,p.especialidades,p.ciudad,p.pais,p.experiencia!=null?p.experiencia+" años de experiencia":""].filter(Boolean).join(" · ")}</p>
 {p.bio&&<p>{p.bio}</p>}
 <Insignias perfil={p.id}/>
 {lugares?.some(l=>l.academias)&&<ul className="perfil-lugares" aria-label="Academias">{lugares.map(({academias:a})=>a&&<li key={a.slug}><Link href={"/a/"+a.slug}><Avatar nombre={a.nombre} foto={foto(a.logo_url)}/>{a.nombre}</Link></li>)}</ul>}
 <DesafiosGanados db={db} persona={p.id}/>
 {!mio&&<BotonTurno href={reserva}/>}
 <Redes enlaces={enlaces} verLocal={local&&ruta+"?vista=local"}/>
 <div className="perfil-cuentas">{secciones.includes("trabajos")&&<Link href={ruta+"?vista=trabajos"}><b>{trabajos.count??0}</b>trabajos</Link>}<Link href={ruta+"?vista=seguidores"}><b>{seguidores.count??0}</b>seguidores</Link><Link href={ruta+"?vista=seguidos"}><b>{seguidos.count??0}</b>seguidos</Link></div>
 {mio?<div className="perfil-acciones"><Link href="/perfil/editar">Editar perfil</Link><Link href="/perfil/editar/estilo">Cambiar estilo</Link><Link href="/perfil/editar/redes">Redes y local</Link><Link href="/agenda">Turnos</Link><Link href={ruta+"?vista=guardados"}>Guardados</Link></div>:<form action={relacion} className="perfil-acciones">
 <input name="destino" type="hidden" value={p.id}/><button data-principal={estado.data?undefined:""} name="accion" value={estado.data?"dejar":"seguir"}>{estado.data?"Dejar de seguir":"Seguir"}</button><Link href={"/mensajes?con="+p.id}>Mensaje</Link>
 <details><summary>Más</summary><div><Denunciar texto="Denunciar perfil" tipo="perfil" id={p.id} persona={{id:p.id,nombre:p.nombre||"Miembro"}}/><button name="accion" value="bloquear">Bloquear</button></div></details></form>}
 {mentoria&&!mio&&<TarjetaMentoria oferta={mentoria} compacta/>}
 <Destacadas uid={user.id} perfil={p.id}/>
 <nav className="perfil-tabs" aria-label="Contenido del perfil">{pestanas.map(([k,nombre])=><Link key={k} aria-current={vista===k?"page":undefined} href={ruta+"?vista="+k}>{nombre}</Link>)}</nav>
 {vista==="local"&&local?<Local local={local}/>:vista==="instagram"&&instagram?<Instagram {...instagram}/>:vista==="seguidores"||vista==="seguidos"?<Lista id={p.id} seguidores={vista==="seguidores"}/>:vista==="cursos"?lista.length?<GrillaCursos cursos={lista}/>:<p>Sin cursos publicados todavía.</p>:vista==="vivos"?<Vivos id={p.id}/>:vista==="tomas"?<CuadriculaTomas perfil={p.id} mio={mio}/>:vista==="trabajos"&&!sp.p?<CuadriculaTrabajos perfil={p.id} ruta={ruta} pagina={pagina} mio={mio}/>:<Muro compacto sp={sp} perfil={p.id} guardados={mio&&vista==="guardados"}/>}
 </section></ProveedorTema>
}
async function Lista({id,seguidores}:{id:string;seguidores:boolean}){
 const db=await crearClienteServidor();
 const {data}=await db.from("red_seguidores").select("actor,destino").eq(seguidores?"destino":"actor",id);
 if(!data?.length)return <p>Todavía no hay personas en esta lista.</p>;
 const {data:personas}=await db.from("perfiles").select("id,nombre,usuario").in("id",data.map(r=>seguidores?r.actor:r.destino));
 return personas?.map(p=><Link className="panel-link" key={p.id} href={"/perfil/"+(p.usuario||p.id)}>{p.nombre||"Miembro"}</Link>)
}
async function Vivos({id}:{id:string}){
 const db=await crearClienteServidor();
 const {data}=await db.from("sesiones_vivo").select("id,curso_id,titulo,inicia_en,estado").eq("anfitrion_id",id).in("estado",["programada","en_curso"]).order("inicia_en");
 return data?.length?data.map(s=><Link className="panel-link" key={s.id} href={"/aula/"+s.curso_id+"/vivo/"+s.id}>{s.titulo} · {s.estado==="en_curso"?"En vivo":new Date(s.inicia_en).toLocaleDateString("es-UY", { timeZone: "America/Montevideo" })}</Link>):<p>Sin clases en vivo programadas.</p>
}

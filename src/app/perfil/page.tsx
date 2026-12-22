import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import Link from "@/componentes/ui/Enlace";
import { SelectorIdioma } from "@/componentes/comun/SelectorIdioma";
import {relacion} from "@/acciones/red";
import { salir } from "@/acciones/auth";
export default async function Perfil({searchParams}:PageProps<"/perfil">){
 const sp=await searchParams;
 const db=await crearClienteServidor();const user = await usuarioActual();
 const {data:p}=user?await db.from("perfiles").select("nombre,rol,puntos_reputacion,usuario,avatar_url").eq("id",user.id).maybeSingle():{data:null};
 const bloqueos=user?(await db.from("red_bloqueos").select("destino,perfiles!red_bloqueos_destino_fkey(nombre)").eq("actor",user.id)).data:[];
 return <div className="vista">
  <h1>Mi perfil</h1>{sp.error&&<p role="alert">No pudimos guardar el cambio. Volvé a intentarlo.</p>}
  {user?<><div className="retomar"><i className="ml-0! bg-cover bg-center" style={p?.avatar_url?{backgroundImage:"url("+JSON.stringify(p.avatar_url)+")"}:undefined}>{!p?.avatar_url&&(p?.nombre||"A").slice(0,1)}</i><span><strong>{p?.nombre||"Mi cuenta"}</strong>{p?.puntos_reputacion??0} puntos de reputación</span></div>
   <div className="redTabs"><Link href={"/perfil/"+(p?.usuario||user.id)}>Ver perfil</Link><Link href="/perfil/editar">Editar perfil</Link><Link href="/perfil/editar/estilo">Cambiar estilo</Link><Link href="/perfil/editar/redes">Redes y local</Link><Link href="/intereses?siguiente=/perfil">Tus intereses</Link><Link href="/mensajes">Mensajes</Link><Link href="/perfil/editar/avisos">Avisos</Link><Link href="/perfil/editar/verificacion">Verificación profesional</Link><Link href="/historias">Mis historias</Link><Link href={"/perfil/"+(p?.usuario||user.id)+"?vista=guardados"}>Guardados</Link></div>{!!bloqueos?.length&&<h2>Personas que bloqueaste</h2>}{bloqueos?.map(b=><form action={relacion} key={b.destino} className="redTabs"><input type="hidden" name="destino" value={b.destino}/><button name="accion" value="desbloquear">Desbloquear a {(b.perfiles as unknown as {nombre:string})?.nombre||"miembro"}</button></form>)}<Link className="panel-link" href="/mi-aprendizaje">Mis cursos y certificados</Link>
   <Link className="panel-link" href="/turnos">Mis turnos reservados</Link>
   <Link className="panel-link" href="/agenda">Agenda para recibir turnos</Link>
   <Link className="panel-link" href="/recetario">Mi recetario</Link>
   <Link className="panel-link" href="/invitar">Invitar amigos y sumar puntos</Link>
   <Link className="panel-link" href="/perfil/editar/curriculum">Tu currículum para buscar trabajo</Link>
   <Link className="panel-link" href="/?publicar=trabajo">Publicar una práctica</Link>
   <Link className="panel-link" href="/oportunidades/mias">Modelos y trabajo</Link>
   <Link className="panel-link" href="/panel/vivos">Transmitir en vivo</Link>
   <Link className="panel-link" href="/panel">Panel docente</Link>
   <Link className="panel-link" href="/compras">Mis compras en la tienda</Link>
   <Link className="panel-link" href="/vender">Vender productos</Link>
   {p?.rol==="admin"&&<Link className="panel-link" href="/admin">Administración</Link>}
  </>:<><p>Ingresá para ver tus clases, tus puntos y los certificados de tu cuenta.</p><div className="acciones">
  <Link href="/ingresar?siguiente=/perfil" className="primary-link">Ingresar</Link>
  <Link href="/registro?siguiente=/perfil">Crear cuenta</Link></div></>}
  <Link className="panel-link solo-navegador" href="/instalar">Instalar PulsoLook en el celular</Link>
  <Link className="panel-link" href="/tienda">Tienda</Link>
  <Link className="panel-link" href="/ayuda">Ayuda y reclamos</Link>
  <Link className="panel-link" href="/probar-camara">Probar cámara y micrófono</Link>
  <Link className="panel-link" href="/planes">Planes de alumnos y docentes</Link>
  <SelectorIdioma />
  {user&&<form action={salir}><button className="panel-link w-full">Cerrar sesión</button></form>}
 </div>
}


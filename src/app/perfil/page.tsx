import { crearClienteServidor } from "@/lib/supabase/servidor";
import Link from "next/link";
import { salir } from "@/acciones/auth";
export default async function Perfil(){
 const db=await crearClienteServidor();const {data:{user}}=await db.auth.getUser();
 const {data:p}=user?await db.from("perfiles").select("nombre,rol,puntos_reputacion").eq("id",user.id).maybeSingle():{data:null};
 return <div className="vista">
  <h1>Mi perfil</h1>
  {user?<><div className="retomar"><i>{(p?.nombre||"A").slice(0,1)}</i><span><strong>{p?.nombre||"Mi cuenta"}</strong>{p?.puntos_reputacion??0} puntos de reputación</span></div>
   <Link className="panel-link" href="/mi-aprendizaje">Mis cursos y certificados</Link>
   <Link className="panel-link" href="/comunidad">Publicar una práctica</Link>
   <Link className="panel-link" href="/panel/vivos">Transmitir en vivo</Link>
   <Link className="panel-link" href="/panel">Panel docente</Link>
   {p?.rol==="admin"&&<Link className="panel-link" href="/admin">Administración</Link>}
  </>:<><p>Ingresá para ver tus clases, tus puntos y los certificados de tu cuenta.</p><div className="acciones">
  <Link href="/ingresar?siguiente=/perfil" className="primary-link">Ingresar</Link>
  <Link href="/registro?siguiente=/perfil">Crear cuenta</Link></div></>}
  <Link className="panel-link" href="/laboratorio">Probar perfiles, cursos e historias</Link>  <Link className="panel-link" href="/probar-camara">Probar cámara y micrófono</Link>
  <Link className="panel-link" href="/planes">Planes de alumnos y docentes</Link>
  <Link className="panel-link" href="/taller?abrir=seguridad">Probar las herramientas de seguridad</Link>
  {user&&<form action={salir}><button className="panel-link w-full">Cerrar sesión</button></form>}
 </div>
}


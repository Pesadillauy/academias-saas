import {FotosPerfil} from '@/componentes/comun/FotosPerfil';
import {editarPerfil} from "@/acciones/red";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import {redirect} from "next/navigation";
import {BotonEnvio} from "@/componentes/creador/BotonEnvio";
import Link from "@/componentes/ui/Enlace";
export default async function Edicion({searchParams}:PageProps<"/perfil/editar">){
 const db=await crearClienteServidor(),user = await usuarioActual();
 if(!user)redirect("/ingresar?siguiente=/perfil/editar");
 const {data:p}=await db.from("perfiles").select("nombre,usuario,bio,ciudad,oficio,especialidades,experiencia").eq("id",user.id).single();
 const err=String((await searchParams).error||"");
 const errores:Record<string,string>={foto:"Revisá las fotos. Usá JPG, PNG o WebP.",ocupado:"El usuario ya está ocupado.",usuario:"Usá de 3 a 30 letras, números, puntos o guiones bajos."};
 return <section className="vista"><Link href="/perfil">‹ Mi perfil</Link><h1 className="my-5">Editar perfil</h1><Link className="panel-link" href="/perfil/editar/estilo">Colores y estilo de tu perfil</Link><Link className="panel-link" href="/perfil/editar/avisos">Avisos en tu celular</Link><Link className="panel-link" href="/perfil/editar/redes">Tus redes, tu página y tu local</Link><Link className="panel-link" href="/perfil/editar/curriculum">Tu currículum para buscar trabajo</Link>
 {!p?<p>La edición aún no está disponible. Volvé a intentarlo en unos minutos.</p>:<form action={editarPerfil} className="redForm">
 {err&&<p role="alert">{errores[err]||"No se pudieron guardar los cambios."}</p>}
 <FotosPerfil/>
 <small>Hasta 5 MB entre las dos fotos. La información del perfil es pública. Evitá datos privados.</small>
 <label>Nombre<input required maxLength={80} name="nombre" defaultValue={p.nombre}/></label>
 <label>Usuario<input required pattern="[a-zA-Z0-9_][a-zA-Z0-9_.]{2,29}" name="usuario" defaultValue={p.usuario||""}/></label>
 <label>Presentación<textarea rows={4} maxLength={600} name="bio" defaultValue={p.bio||""}/></label>
 <label>Oficio<input name="oficio" maxLength={90} defaultValue={p.oficio||""}/></label>
 <label>Especialidades<input name="especialidades" maxLength={150} defaultValue={p.especialidades||""}/></label>
 <label>Ciudad<input name="ciudad" maxLength={70} defaultValue={p.ciudad||""}/></label>
 <label>Años de experiencia<input name="experiencia" type="number" min={0} max={90} defaultValue={p.experiencia??""}/></label>
 <BotonEnvio textoCargando="Guardando…">Guardar perfil</BotonEnvio></form>}</section>
}


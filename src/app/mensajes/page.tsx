import {redirect} from "next/navigation";
import Link from "next/link";
import {crearClienteServidor} from "@/lib/supabase/servidor";
import {mensaje,verificar} from "@/acciones/social";
import {relacion} from "@/acciones/red";
export default async function Mensajes({searchParams}:PageProps<"/mensajes">){
 const sp=await searchParams,db=await crearClienteServidor(),{data:{user}}=await db.auth.getUser();
 if(!user)redirect("/ingresar?siguiente=/mensajes");
 const con=typeof sp.con==="string"&&/^[a-f0-9-]{36}$/i.test(sp.con)&&sp.con!==user.id?sp.con:"";
 const {data:permisos}=await db.from("red_permisos").select("emisor,receptor,estado");
 const ids=Array.from(new Set([...(permisos??[]).filter(x=>x.estado!=="rechazado").map(x=>x.emisor===user.id?x.receptor:x.emisor),...(con?[con]:[])]));
 const {data:personas}=await db.from("perfiles").select("id,nombre").in("id",ids.length?ids:[user.id]);
 const otra=con&&(await db.rpc("red_visible",{otro:con})).data?personas?.find(u=>u.id===con):null;
 const salida=permisos?.find(p=>p.receptor===con),entrada=permisos?.find(p=>p.emisor===con);
 const {data:textos}=otra?await db.from("red_mensajes").select("id,emisor,texto").or("emisor.eq."+con+",receptor.eq."+con).order("creado",{ascending:false}).limit(60):{data:[]};
 const {data:v}=await db.from("red_verificacion").select("estado,tipo").eq("perfil",user.id).maybeSingle();
 return <section className="vista"><h1>Mensajes</h1><p>Elegí quién puede escribirte. Cada persona autoriza por separado los mensajes que recibe.</p>
 {sp.error&&<p role="alert">No se guardó el cambio. Revisá los permisos y esperá unos segundos.</p>}
 <nav className="redTabs">{ids.map(id=><Link key={id} href={"/mensajes?con="+id}>{personas?.find(u=>u.id===id)?.nombre||"Miembro"}{permisos?.some(p=>p.emisor===id&&p.estado==="pendiente")?" · Solicitud":""}</Link>)}</nav>
 {otra?<><Link className="panel-link" href={"/perfil/"+con}>{otra.nombre} · Ver perfil</Link>
 <form action={mensaje} className="redTabs"><input type="hidden" name="otro" value={con}/>
 {entrada?.estado==="pendiente"&&<><button name="op" value="aceptado">Permitir mensajes</button><button name="op" value="rechazado">Rechazar</button></>}
 {entrada?.estado==="aceptado"&&<button name="op" value="rechazado">Retirar permiso</button>}
 {entrada?.estado==="rechazado"&&<button name="op" value="aceptado">Volver a permitir</button>}
 {!salida&&<button name="op" value="pedir">Pedir permiso para escribir</button>}
 {salida?.estado==="pendiente"&&<small>Esperando autorización</small>}
 {salida?.estado==="rechazado"&&<small>Mensajes no autorizados</small>}</form>
 {textos?.slice().reverse().map(t=><p key={t.id} className="break-words"><b>{t.emisor===user.id?"Vos":otra.nombre} · </b>{t.texto}</p>)}
 {salida?.estado==="aceptado"&&<form className="redForm" action={mensaje}><input type="hidden" name="otro" value={con}/><input name="texto" required maxLength={500} placeholder="Escribí tu mensaje"/><button className="primary-link" name="op" value="enviar">Enviar</button></form>}
 <form action={relacion} className="redTabs"><input type="hidden" name="destino" value={con}/><input type="hidden" name="motivo" value="Acoso en mensajes"/><button name="accion" value="bloquear">Bloquear</button><button name="accion" value="denunciar">Denunciar acoso</button><a href={"?con="+con}>Actualizar</a></form>
 </>:<p>Para iniciar una conversación, entrá al perfil de la persona.</p>}
 <details className="panel-link" id="verificacion"><summary>Verificación profesional</summary>{v?<p>{v.tipo} · Solicitud {v.estado}</p>:<form action={verificar} className="redForm">
 <label>Tipo de perfil<select name="tipo"><option>Docente</option><option>Empresa</option></select></label>
 <label>Referencia profesional o enlace público<textarea name="respaldo" required maxLength={400} placeholder="Evitá datos privados o documentos personales"/></label>
 <button className="primary-link">Solicitar revisión</button></form>}</details></section>
}

import { usuarioActual } from "@/lib/supabase/servidor";
import { redirect } from "next/navigation";
import { Muestra, Practicas } from "@/componentes/landing/InicioAcademia";
import Link from "next/link";
export const metadata = { title: "Comunidad", description: "Trabajos y consejos de barbería, peluquería, color, uñas y estética." };
export default async function MuroPublico({searchParams}:PageProps<"/muro">){
  const {rubro}=await searchParams;
  if(await usuarioActual())redirect("/comunidad");
  return <div className="vista">
    <div className="linea"><h1>Comunidad</h1><Link href="/taller">Taller de prueba</Link></div>
    <Practicas/><div className="acciones"><Link href="/ingresar?siguiente=/comunidad" className="primary-link">Ingresá al muro</Link><Link href="/registro?siguiente=/comunidad">Crear cuenta</Link></div>
    <Muestra ruta="/muro" rubro={typeof rubro==="string"?rubro:undefined}/>
  </div>
}

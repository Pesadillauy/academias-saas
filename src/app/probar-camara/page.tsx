import Link from "@/componentes/ui/Enlace";
import { Estudio } from "@/componentes/vivo/Estudio";
export const metadata={title:"Probar cámara y micrófono",robots:{index:false}};
export default function Probar(){
 return <div className="mx-auto max-w-5xl px-4 py-5">
  <h1 className="mb-4 text-2xl font-bold">Probá tu cámara</h1>
  <Estudio/>
  <Link className="panel-link" href="/panel/vivos">Ir al panel docente para transmitir</Link>
 </div>
}

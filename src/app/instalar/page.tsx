import { PasosInstalar } from "@/componentes/app/PasosInstalar";
import { conBase } from "@/lib/rutas";
import { metadatosPublicos } from "@/lib/seo";

export const metadata = metadatosPublicos({ titulo: "Instalar en el celular", descripcion: "Sumá PulsoLook a la pantalla de tu celular y entrá directo, sin pasar por una tienda de apps.", ruta: "/instalar" });

export default function Instalar() {
  return (
    <div className="vista instalar">
      <header>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={conBase("/app/icono-192.png")} alt="" width={76} height={76} />
        <div><h1>PulsoLook en tu celular</h1><p>Queda con su ícono, como cualquier app, y se abre a pantalla completa. No hace falta pasar por una tienda.</p></div>
      </header>
      <PasosInstalar />
    </div>
  );
}

import { redirect } from "next/navigation";
import { guardarClaveNueva } from "@/acciones/auth";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Campo, Input, Tarjeta } from "@/componentes/ui/basicos";
import { usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Contraseña nueva" };

export default async function ClaveNueva({ searchParams }: PageProps<"/clave-nueva">) {
  if (!(await usuarioActual())) redirect("/recuperar");
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="font-display text-3xl font-semibold">Elegí una contraseña nueva</h1>
      <Tarjeta className="mt-6 p-6">
        <Avisos sp={await searchParams} />
        <form action={guardarClaveNueva} className="space-y-4">
          <Campo etiqueta="Contraseña nueva" ayuda="8 caracteres o más"><Input name="clave" type="password" required minLength={8} autoComplete="new-password" /></Campo>
          <BotonEnvio className="w-full">Guardar contraseña</BotonEnvio>
        </form>
      </Tarjeta>
    </div>
  );
}

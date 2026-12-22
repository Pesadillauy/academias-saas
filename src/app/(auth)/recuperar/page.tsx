import Link from "@/componentes/ui/Enlace";
import { pedirClaveNueva } from "@/acciones/auth";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Campo, Input, Tarjeta } from "@/componentes/ui/basicos";

export const metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default async function Recuperar({ searchParams }: PageProps<"/recuperar">) {
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="font-display text-3xl font-semibold">Recuperá tu contraseña</h1>
      <p className="mt-1 text-sm text-suave">Te mandamos un enlace para elegir una nueva. Abrilo en este mismo navegador.</p>
      <Tarjeta className="mt-6 p-6">
        <Avisos sp={await searchParams} />
        <form action={pedirClaveNueva} className="space-y-4">
          <Campo etiqueta="Email"><Input name="email" type="email" required autoComplete="email" /></Campo>
          <BotonEnvio className="w-full" textoCargando="Enviando…">Enviar enlace</BotonEnvio>
        </form>
      </Tarjeta>
      <p className="mt-4 text-center text-sm"><Link className="underline" href="/ingresar">Volver a ingresar</Link></p>
    </div>
  );
}

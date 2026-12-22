import Link from "next/link";
import { BotonesSociales } from "@/componentes/comun/BotonesSociales";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Campo, Input, MensajeError, Tarjeta } from "@/componentes/ui/basicos";

export function FormAuth({ modo, accion, error, ok, siguiente }: {
  modo: "ingresar" | "registro"; accion: (f: FormData) => Promise<void>; error?: string; ok?: string; siguiente?: string;
}) {
  const registro = modo === "registro";
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="font-display text-3xl font-semibold">{registro ? "Creá tu cuenta" : "Ingresá"}</h1>
      <p className="mt-1 text-sm text-suave">{registro ? "Aprendé o enseñá con la misma cuenta." : "Seguí donde lo dejaste."}</p>
      <Tarjeta className="mt-6 p-6">
        {(error || ok) && (<div className="mb-4 space-y-2">
          <MensajeError mensaje={error} />
          {ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{ok}</p>}
        </div>)}
        <BotonesSociales origen={modo} siguiente={siguiente} />
        <div className="my-5 flex items-center gap-3 text-xs text-suave">
          <span className="h-px flex-1 bg-borde" />o con tu email<span className="h-px flex-1 bg-borde" />
        </div>
        <form action={accion} className="space-y-4">
          <input type="hidden" name="siguiente" value={siguiente ?? ""} />
          {registro && <Campo etiqueta="Nombre"><Input name="nombre" required autoComplete="name" /></Campo>}
          <Campo etiqueta="Email"><Input name="email" type="email" required autoComplete="email" /></Campo>
          <Campo etiqueta="Contraseña"><Input name="clave" type="password" required minLength={registro ? 8 : 6} autoComplete={registro ? "new-password" : "current-password"} /></Campo>
          <BotonEnvio className="w-full" textoCargando="Un momento…">{registro ? "Crear cuenta" : "Ingresar"}</BotonEnvio>
          {!registro && <Link className="flex min-h-11 items-center justify-center text-sm underline" href="/recuperar">Olvidé mi contraseña</Link>}
        </form>
        {registro && <p className="mt-4 text-xs leading-relaxed text-suave">Al crear tu cuenta, también con Google, aceptás los <Link className="underline" href="/legales/terminos">Términos</Link> y la <Link className="underline" href="/legales/privacidad">Política de privacidad</Link>.</p>}
      </Tarjeta>
      <p className="mt-4 text-center text-sm text-suave">
        {registro ? <>¿Ya tenés cuenta? <Link className="underline" href={`/ingresar?siguiente=${encodeURIComponent(siguiente ?? "")}`}>Ingresá</Link></> : <>¿Primera vez? <Link className="underline" href={`/registro?siguiente=${encodeURIComponent(siguiente ?? "")}`}>Creá tu cuenta</Link></>}
      </p>
    </div>
  );
}

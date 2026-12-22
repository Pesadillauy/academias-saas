import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { AreaTexto, Campo, Input, Tarjeta } from "@/componentes/ui/basicos";
import type { FichaLocal } from "@/dominio/ficha-local";
import { MAX_PUBLICACIONES, type Redes } from "@/dominio/redes";
import { FotosLocal } from "./FotosLocal";
import "./perfil.css";

/** Redes, trabajos de Instagram y local. Sirve igual para una academia y para una persona. */
export function FormularioRedes({ accion, redes, local, academiaId, textoSitio }: {
  accion: (fd: FormData) => Promise<void>; redes: Redes; local: FichaLocal | null; academiaId?: string;
  /** Solo en perfiles personales: cómo se llama el botón de la página propia. */
  textoSitio?: string;
}) {
  return (
    <form action={accion} className="space-y-6">
      {academiaId && <input type="hidden" name="academia_id" value={academiaId} />}
      <Tarjeta className="space-y-5 p-4 sm:p-6">
        <div><h2 className="font-display text-lg font-semibold">Tus redes</h2><p className="mt-1 text-sm text-suave">Completá solo las que uses. Aparecen como botones en tu perfil y las puede ver cualquiera.</p></div>
        <div className="grid gap-4 md:grid-cols-2">
          <Campo etiqueta="Instagram"><Input name="instagram" defaultValue={redes.instagram ? "@" + redes.instagram : ""} placeholder="@tuusuario" autoCapitalize="none" /></Campo>
          <Campo etiqueta="Facebook"><Input name="facebook" defaultValue={redes.facebook ? "facebook.com/" + redes.facebook : ""} placeholder="Pegá el enlace de tu página" autoCapitalize="none" /></Campo>
          <Campo etiqueta="TikTok"><Input name="tiktok" defaultValue={redes.tiktok ? "@" + redes.tiktok : ""} placeholder="@tuusuario" autoCapitalize="none" /></Campo>
          <Campo etiqueta="WhatsApp"><Input name="whatsapp" type="tel" pattern="[\s\(\)\+]*[1-9][\d\s\(\)\.\-]{7,22}" title="Con código de país y sin el 0 adelante. Ejemplo: +598 99 123 456" defaultValue={redes.whatsapp ? "+" + redes.whatsapp : ""} placeholder="+598 99 123 456" /></Campo>
          <Campo etiqueta="Página propia"><Input name="sitio" inputMode="url" defaultValue={redes.sitio ?? ""} placeholder="www.tupagina.com" autoCapitalize="none" /></Campo>
          {textoSitio !== undefined && <Campo etiqueta="Texto del botón de tu página (opcional)"><Input name="etiqueta" maxLength={48} defaultValue={textoSitio} placeholder="Reservá tu turno" /></Campo>}
        </div>
      </Tarjeta>
      <Tarjeta className="space-y-5 p-4 sm:p-6">
        <div><h2 className="font-display text-lg font-semibold">Tus trabajos de Instagram</h2><p className="mt-1 text-sm text-suave">Se ven adentro de tu perfil de PulsoLook. Tu cuenta de Instagram tiene que ser pública.</p></div>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input type="checkbox" name="muro_instagram" defaultChecked={redes.muro_instagram !== false} className="h-5 w-5 flex-none" />
          Mostrar mis últimas publicaciones
        </label>
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Trabajos destacados <span className="font-normal text-suave">(opcional, hasta {MAX_PUBLICACIONES})</span></legend>
          <p className="text-sm text-suave">En Instagram abrí la publicación, tocá Compartir, copiá el enlace y pegalo acá.</p>
          {Array.from({ length: MAX_PUBLICACIONES }, (_, i) => (
            <Input key={i} name="publicacion" pattern=".*instagram\.com/.*(p|reel|reels|tv)/.+" title="Pegá el enlace de una publicación o un reel de Instagram" aria-label={`Enlace del trabajo ${i + 1}`} defaultValue={redes.publicaciones?.[i] ? `https://www.instagram.com/${redes.publicaciones[i]}/` : ""} placeholder="https://www.instagram.com/p/…" autoCapitalize="none" />
          ))}
        </fieldset>
      </Tarjeta>
      <Tarjeta className="space-y-5 p-4 sm:p-6">
        <div><h2 className="font-display text-lg font-semibold">Tu local</h2><p className="mt-1 text-sm text-suave">Mostrá dónde atendés. Si trabajás en tu casa, podés poner solo la ciudad y las fotos.</p></div>
        <FotosLocal key={local?.fotos.join() ?? ""} guardadas={local?.fotos ?? []} />
        <div className="grid gap-4 md:grid-cols-2">
          <Campo etiqueta="Nombre del local"><Input name="local_nombre" maxLength={80} defaultValue={local?.nombre ?? ""} /></Campo>
          <Campo etiqueta="Ciudad"><Input name="local_ciudad" maxLength={80} defaultValue={local?.ciudad ?? ""} /></Campo>
          <Campo etiqueta="Dirección" ayuda="Con la dirección aparece el botón Cómo llegar."><Input name="local_direccion" maxLength={160} defaultValue={local?.direccion ?? ""} placeholder="Calle y número" /></Campo>
          <Campo etiqueta="Horario"><AreaTexto name="local_horario" maxLength={300} defaultValue={local?.horario ?? ""} placeholder={"Martes a viernes de 10 a 19\nSábados de 9 a 14"} /></Campo>
        </div>
      </Tarjeta>
      <BotonEnvio>Guardar</BotonEnvio>
    </form>
  );
}
